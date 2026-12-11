using System.Diagnostics;
using System.Net;
using System.Text.Json;
using CommerceMesh.Contracts;
using Xunit;
using Xunit.Abstractions;

namespace CommerceMesh.Tests.IntegrationTests;

public sealed class CommerceAcceptanceTests(CommerceFixture fixture, ITestOutputHelper output) : IClassFixture<CommerceFixture>
{
    [CommerceFact]
    public async Task CM01_InsufficientStockFailsWithoutPayment()
    {
        var customer = await fixture.CustomerAsync();
        var product = await fixture.ProductAsync(await fixture.OperatorAsync());
        var order = await fixture.CheckoutAsync(customer, product);

        await fixture.WaitForOrderAsync(customer, order, "Failed");
        Assert.Contains("StockRejected", await fixture.TimelineAsync(customer, order));
        Assert.Equal(0L, await PaymentAttemptsAsync(order));
        Assert.Equal("Rejected", await ReservationStateAsync(order));
    }

    [CommerceFact]
    public async Task CM02_DeclineReleasesReservedStockAndThenFails()
    {
        var customer = await fixture.CustomerAsync();
        var product = await fixture.ProductAsync(await fixture.OperatorAsync(), available: 2);
        var order = await fixture.CheckoutAsync(customer, product, "Decline");

        await fixture.WaitForOrderAsync(customer, order, "Failed");
        AssertInOrder(await fixture.TimelineAsync(customer, order), "StockReserved", "PaymentFailed", "ReservationReleased");
        Assert.Equal("Released", await ReservationStateAsync(order));
        Assert.Equal("Failed", await PaymentStateAsync(order));
        await AssertStockAsync(product, available: 2);
        output.WriteLine("Decline reached Failed after ReservationReleased. Available stock returned to 2 and reserved stock to 0.");
    }

    [CommerceFact]
    public async Task CM03_ConfirmedRequiresInventoryCommitAcknowledgement()
    {
        var customer = await fixture.CustomerAsync();
        var product = await fixture.ProductAsync(await fixture.OperatorAsync(), available: 2);
        fixture.Stop("payment");
        Guid order;
        try
        {
            order = await fixture.CheckoutAsync(customer, product);
            await fixture.WaitForOrderAsync(customer, order, "StockReserved");
            fixture.Stop("inventory");
        }
        finally
        {
            fixture.Start("payment");
        }

        try
        {
            await fixture.WaitForOrderAsync(customer, order, "Paid");
            Assert.DoesNotContain("ReservationCommitted", await fixture.TimelineAsync(customer, order));
            Assert.Equal("Reserved", await ReservationStateAsync(order));
        }
        finally
        {
            fixture.Start("inventory");
        }

        await fixture.WaitForOrderAsync(customer, order, "Confirmed");
        AssertInOrder(await fixture.TimelineAsync(customer, order), "StockReserved", "PaymentSucceeded", "ReservationCommitted");
        var details = await fixture.OrderAsync(customer, order);
        Assert.Equal("AZN", details.GetProperty("currency").GetString());
        var line = Assert.Single(details.GetProperty("lines").EnumerateArray());
        Assert.Equal(product, line.GetProperty("productId").GetGuid());
        Assert.Equal("Acceptance product", line.GetProperty("nameSnapshot").GetString());
        Assert.Equal(2450, line.GetProperty("unitPriceMinor").GetInt64());
        Assert.Equal("Committed", await ReservationStateAsync(order));
        await AssertStockAsync(product, available: 1);
        output.WriteLine("Success waited in Paid during the Inventory outage, then reached Confirmed after ReservationCommitted.");
    }

    [CommerceFact]
    public async Task CM04_DuplicateCheckoutCommandsAndEventsHaveOneBusinessEffect()
    {
        var customer = await fixture.CustomerAsync();
        var product = await fixture.ProductAsync(await fixture.OperatorAsync(), available: 3);
        var key = Guid.NewGuid().ToString();

        var accepted = await Task.WhenAll(fixture.CheckoutAsync(customer, product, key: key),
            fixture.CheckoutAsync(customer, product, key: key));
        var order = accepted[0];
        Assert.All(accepted, id => Assert.Equal(order, id));
        await fixture.WaitForOrderAsync(customer, order, "Confirmed");

        using var conflicting = await fixture.SendAsync(HttpMethod.Post, "/api/orders", customer,
            new { lines = new[] { new { productId = product, quantity = 2 } }, sandboxPaymentScenario = "Success" }, key);
        Assert.Equal(HttpStatusCode.Conflict, conflicting.StatusCode);

        var originalReserve = await ReadOutboxAsync("orders", order, nameof(ReserveStock));
        var originalCharge = await ReadOutboxAsync("orders", order, nameof(ChargeSandbox));
        var originalSuccess = await ReadOutboxAsync("payment", order, nameof(PaymentSucceeded));
        foreach (var message in new[] { originalReserve, originalCharge, originalSuccess })
        {
            await fixture.PublishAsync(message);
            await fixture.PublishAsync(message);
        }

        await PublishAndWaitAsync("inventory", originalReserve with { EventId = Guid.NewGuid() });
        await PublishAndWaitAsync("payment", originalCharge with { EventId = Guid.NewGuid() });
        await PublishAndWaitAsync("orders", originalSuccess with { EventId = Guid.NewGuid() });
        Assert.Equal(1L, await fixture.ScalarAsync<long>("inventory", """
            SELECT count(*) FROM "Reservations" WHERE "OrderId" = @order
            """, ("order", order)));
        Assert.Equal(1L, await PaymentAttemptsAsync(order));
        Assert.Equal(1, (await fixture.TimelineAsync(customer, order)).Count(item => item == "PaymentSucceeded"));
        await AssertStockAsync(product, available: 2);
    }

    [CommerceFact]
    public async Task CM05_BrokerAndOrdersRestartPreservePendingOutbox()
    {
        var customer = await fixture.CustomerAsync();
        var product = await fixture.ProductAsync(await fixture.OperatorAsync(), available: 2);
        await fixture.SetBrokerRunningAsync(false);
        Guid order;
        Guid eventId;
        try
        {
            order = await fixture.CheckoutAsync(customer, product);
            eventId = (await ReadOutboxAsync("orders", order, nameof(ReserveStock))).EventId;
            Assert.Equal(0, await OutboxStateAsync(eventId));
            fixture.Stop("orders");
            Assert.Equal(0, await OutboxStateAsync(eventId));
            fixture.Start("orders");
        }
        finally
        {
            await fixture.SetBrokerRunningAsync(true);
        }

        await fixture.WaitForOrderAsync(customer, order, "Confirmed");
        Assert.Equal(1, await OutboxStateAsync(eventId));
        await AssertStockAsync(product, available: 1);
        output.WriteLine("Recovery preserved the same ReserveStock event ID through RabbitMQ and Orders restart.");
    }

    [CommerceFact]
    public async Task CM05_MaintenanceReplaysInboxAndOutboxWithOriginalIds()
    {
        var customer = await fixture.CustomerAsync();
        var product = await fixture.ProductAsync(await fixture.OperatorAsync(), available: 2);
        var order = await fixture.CheckoutAsync(customer, product);
        await fixture.WaitForOrderAsync(customer, order, "Confirmed");

        var outcome = EventEnvelope.Create(order, new OrderCreated(order, 2450));
        var previousDeadCount = await fixture.OrdersDeadLetterCountAsync();
        Assert.Equal(0L, await OrdersInboxCountAsync(outcome.EventId));
        await fixture.PublishToOrdersDeadLetterAsync(outcome);
        await fixture.RunServiceCommandAsync("orders", "--replay-inbox", outcome.EventId.ToString());
        await CommerceFixture.EventuallyAsync(async () => await OrdersInboxCountAsync(outcome.EventId) == 1,
            "the replayed envelope to be committed under its original inbox ID");
        Assert.Equal(previousDeadCount, await fixture.OrdersDeadLetterCountAsync());

        await fixture.PublishToOrdersDeadLetterAsync(outcome);
        await fixture.RunServiceCommandAsync("orders", "--replay-inbox", outcome.EventId.ToString());
        Assert.Equal(previousDeadCount + 1, await fixture.OrdersDeadLetterCountAsync());
        Assert.Equal(1L, await OrdersInboxCountAsync(outcome.EventId));

        var reserve = await ReadOutboxAsync("orders", order, nameof(ReserveStock));
        fixture.Stop("orders");
        try
        {
            Assert.Equal(reserve.EventId, await fixture.ScalarAsync<Guid>("orders", """
                UPDATE "OutboxMessages" SET "State" = 2, "Attempts" = 4
                WHERE "EventId" = @event AND "State" = 1 RETURNING "EventId"
                """, ("event", reserve.EventId)));
            await fixture.RunServiceCommandAsync("orders", "--replay-outbox", reserve.EventId.ToString());
            Assert.Equal(0, await OutboxStateAsync(reserve.EventId));
            Assert.Equal(0, await fixture.ScalarAsync<int>("orders", """
                SELECT "Attempts" FROM "OutboxMessages" WHERE "EventId" = @event
                """, ("event", reserve.EventId)));
            Assert.Equal(reserve.EventId, (await ReadOutboxAsync("orders", order, nameof(ReserveStock))).EventId);
        }
        finally
        {
            fixture.Start("orders");
        }

        await CommerceFixture.EventuallyAsync(async () => await OutboxStateAsync(reserve.EventId) == 1,
            "the original outbox row to publish with the worker restarted");
        Assert.Equal(1L, await fixture.ScalarAsync<long>("inventory", """
            SELECT count(*) FROM "InboxMessages" WHERE "EventId" = @event
            """, ("event", reserve.EventId)));
        await AssertStockAsync(product, available: 1);
        output.WriteLine($"Inbox replay preserved {outcome.EventId}; a processed repeat stayed in the DLQ.");
        output.WriteLine($"Outbox replay reset attempts and republished ReserveStock {reserve.EventId} without a second stock effect.");
    }

    [CommerceFact]
    public async Task CM06_PaymentTimeoutWaitsForRefundAfterLateSuccess()
    {
        var customer = await fixture.CustomerAsync();
        var operatorToken = await fixture.OperatorAsync();
        var product = await fixture.ProductAsync(operatorToken, available: 2);
        fixture.Stop("payment");
        Guid order;
        try
        {
            order = await fixture.CheckoutAsync(customer, product);
            await fixture.WaitForOrderAsync(customer, order, "StockReserved");
            for (var retry = 1; retry <= 3; retry++)
            {
                await ExpirePaymentStepAsync(order, exhaustRetries: false);
                await CommerceFixture.EventuallyAsync(async () => await fixture.ScalarAsync<int>("orders", """
                    SELECT "Retries" FROM "Sagas" WHERE "OrderId" = @order
                    """, ("order", order)) == retry, $"saga retry {retry}");
            }
            Assert.Equal(4L, await fixture.ScalarAsync<long>("orders", """
                SELECT count(*) FROM "OutboxMessages" WHERE "CorrelationId" = @order AND "Type" = 'ChargeSandbox'
                """, ("order", order)));
            await ExpirePaymentStepAsync(order, exhaustRetries: false);
            await fixture.WaitForOrderAsync(customer, order, "Compensating");
            await CommerceFixture.EventuallyAsync(async () =>
                (await fixture.TimelineAsync(customer, order)).Contains("ReservationReleased"), "release acknowledgement");

            var late = EventEnvelope.Create(order, new PaymentSucceeded(order, Guid.NewGuid(), 2450));
            await PublishAndWaitAsync("orders", late);
            Assert.Equal("Compensating", (await fixture.OrderAsync(customer, order)).GetProperty("status").GetString());
            Assert.Equal(1L, await fixture.ScalarAsync<long>("orders", """
                SELECT count(*) FROM "OutboxMessages"
                WHERE "CorrelationId" = @order AND "Type" = 'RefundSandbox' AND "Payload"->>'causationId' = @causation
                """, ("order", order), ("causation", late.EventId.ToString())));
            var sagaPath = $"/api/ops/sagas/{order}";
            using var saga = await fixture.SendAsync(HttpMethod.Get, sagaPath, operatorToken);
            var version = (await CommerceFixture.JsonAsync(saga, HttpStatusCode.OK)).GetProperty("version").GetInt64();
            using var stale = await fixture.SendAsync(HttpMethod.Post, sagaPath + "/retry", operatorToken,
                new { reason = "Retry payment recovery", expectedVersion = version - 1 });
            Assert.Equal(HttpStatusCode.Conflict, stale.StatusCode);
            using var retryAccepted = await fixture.SendAsync(HttpMethod.Post, sagaPath + "/retry", operatorToken,
                new { reason = "Retry payment recovery", expectedVersion = version });
            Assert.Equal(HttpStatusCode.Accepted, retryAccepted.StatusCode);
        }
        finally
        {
            fixture.Start("payment");
        }

        await fixture.WaitForOrderAsync(customer, order, "Failed");
        AssertInOrder(await fixture.TimelineAsync(customer, order), "CompensationStarted", "ReservationReleased", "PaymentRefunded");
        using var terminalSaga = await fixture.SendAsync(HttpMethod.Get, $"/api/ops/sagas/{order}", operatorToken);
        var terminalVersion = (await CommerceFixture.JsonAsync(terminalSaga, HttpStatusCode.OK)).GetProperty("version").GetInt64();
        using var terminalRetry = await fixture.SendAsync(HttpMethod.Post, $"/api/ops/sagas/{order}/retry", operatorToken,
            new { reason = "Terminal retry should be rejected", expectedVersion = terminalVersion });
        Assert.Equal(HttpStatusCode.Conflict, terminalRetry.StatusCode);
        Assert.Equal("Refunded", await PaymentStateAsync(order));
        await PublishAndWaitAsync("payment", EventEnvelope.Create(order, new ChargeSandbox(order, 2450, PaymentScenario.Success)));
        Assert.Equal("Refunded", await PaymentStateAsync(order));
        Assert.Equal(1L, await fixture.ScalarAsync<long>("payment", """
            SELECT count(*) FROM "Refunds" r JOIN "PaymentAttempts" p ON r."PaymentId" = p."Id" WHERE p."OrderId" = @order
            """, ("order", order)));
        await AssertStockAsync(product, available: 2);
    }

    [CommerceFact]
    public async Task CM06_OutOfOrderCommitIsDeferredThenCompensatedWithOneStockRestore()
    {
        var customer = await fixture.CustomerAsync();
        var product = await fixture.ProductAsync(await fixture.OperatorAsync(), available: 2);
        fixture.Stop("payment");
        Guid order;
        try
        {
            order = await fixture.CheckoutAsync(customer, product);
            await fixture.WaitForOrderAsync(customer, order, "StockReserved");
            await PublishAndWaitAsync("inventory", EventEnvelope.Create(order, new CommitReservation(order)));
            await CommerceFixture.EventuallyAsync(async () =>
                (await fixture.TimelineAsync(customer, order)).Contains("Deferred:ReservationCommitted"), "deferred early commit acknowledgement");
            Assert.Equal("StockReserved", (await fixture.OrderAsync(customer, order)).GetProperty("status").GetString());
            Assert.Equal("Committed", await ReservationStateAsync(order));
            await AssertStockAsync(product, available: 1);

            await ExpirePaymentStepAsync(order, exhaustRetries: true);
            await CommerceFixture.EventuallyAsync(async () =>
                await ReservationStateAsync(order) == "Released", "compensation restored committed stock");
            Assert.Equal("Compensating", (await fixture.OrderAsync(customer, order)).GetProperty("status").GetString());
            await PublishAndWaitAsync("inventory", EventEnvelope.Create(order, new ReleaseReservation(order)));
            await PublishAndWaitAsync("inventory", EventEnvelope.Create(order, new ReserveStock(order, [new StockItem(product, 1)])));
            Assert.Equal("Released", await ReservationStateAsync(order));
            await AssertStockAsync(product, available: 2);
        }
        finally
        {
            fixture.Start("payment");
        }
        await fixture.WaitForOrderAsync(customer, order, "Failed");
        Assert.Contains("ReservationCommitted", await fixture.TimelineAsync(customer, order));
        Assert.DoesNotContain("Confirmed", await fixture.TimelineAsync(customer, order));
        output.WriteLine("The deferred commit was reconciled during compensation. Stock was restored once and Failed followed both acknowledgements.");
    }

    [CommerceFact]
    public async Task CM06_MalformedEarlyOutcomeIsQuarantinedBeforeReconciliation()
    {
        var customer = await fixture.CustomerAsync();
        var product = await fixture.ProductAsync(await fixture.OperatorAsync(), available: 1);
        fixture.Stop("inventory");
        Guid order;
        try
        {
            order = await fixture.CheckoutAsync(customer, product);
            var malformed = EventEnvelope.Create(order, new { orderId = order, amountMinor = 2450 })
                with { Type = nameof(PaymentSucceeded) };
            var before = await fixture.OrdersDeadLetterCountAsync();
            await fixture.PublishAsync(malformed);
            await CommerceFixture.EventuallyAsync(async () => await fixture.OrdersDeadLetterCountAsync() > before,
                "invalid outcome to reach the Orders dead-letter queue");
            Assert.Equal(0L, await fixture.ScalarAsync<long>("orders", """
                SELECT count(*) FROM "PendingSagaEvents" WHERE "EventId" = @id
                """, ("id", malformed.EventId)));
        }
        finally
        {
            fixture.Start("inventory");
        }
        await fixture.WaitForOrderAsync(customer, order, "Confirmed");
    }

    [CommerceFact]
    public async Task CM07_ConcurrentOrdersCompetingForLastUnitNeverOversell()
    {
        var customer = await fixture.CustomerAsync();
        var product = await fixture.ProductAsync(await fixture.OperatorAsync(), available: 1);
        using var replica = fixture.InventoryReplica();
        replica.Start();
        await fixture.WaitForInventoryConsumersAsync(2);
        var orders = await fixture.WhileStockLockedAsync(product, async () =>
        {
            var accepted = await Task.WhenAll(fixture.CheckoutAsync(customer, product), fixture.CheckoutAsync(customer, product));
            await CommerceFixture.EventuallyAsync(async () => await fixture.ScalarAsync<long>("inventory", """
                SELECT count(*) FROM pg_stat_activity
                WHERE datname = current_database() AND wait_event_type = 'Lock'
                  AND query LIKE '%FROM "Stock"%' AND query LIKE '%FOR UPDATE%'
                """) == 2, "two inventory transactions competing for the stock lock");
            return accepted;
        });

        var terminal = new Dictionary<Guid, string?>();
        await CommerceFixture.EventuallyAsync(async () =>
        {
            foreach (var order in orders)
                terminal[order] = (await fixture.OrderAsync(customer, order)).GetProperty("status").GetString();
            return terminal.Values.All(status => status is "Confirmed" or "Failed");
        }, "one winner and one loser to settle");
        Assert.Single(terminal, order => order.Value == "Confirmed");
        var losingOrder = Assert.Single(terminal, order => order.Value == "Failed");
        Assert.Equal(0L, await PaymentAttemptsAsync(losingOrder.Key));
        await AssertStockAsync(product, available: 0);
    }

    [CommerceFact]
    public async Task CM08_SecuresOrdersOperatorRoutesPrivateRoutesAndDatabaseOwnership()
    {
        var owner = await fixture.CustomerAsync();
        var stranger = await fixture.CustomerAsync();
        var product = await fixture.ProductAsync(await fixture.OperatorAsync(), available: 1);
        var order = await fixture.CheckoutAsync(owner, product);
        await fixture.WaitForOrderAsync(owner, order, "Confirmed");

        using var privateOrder = await fixture.SendAsync(HttpMethod.Get, $"/api/orders/{order}", stranger);
        Assert.Equal(HttpStatusCode.NotFound, privateOrder.StatusCode);
        using var privateTimeline = await fixture.SendAsync(HttpMethod.Get, $"/api/orders/{order}/timeline", stranger);
        Assert.Equal(HttpStatusCode.NotFound, privateTimeline.StatusCode);
        using var anonymous = await fixture.SendAsync(HttpMethod.Get, "/api/orders/my");
        Assert.Equal(HttpStatusCode.Unauthorized, anonymous.StatusCode);
        using var invalidSignature = await fixture.SendAsync(HttpMethod.Get, "/api/orders/my", TamperSignature(owner));
        Assert.Equal(HttpStatusCode.Unauthorized, invalidSignature.StatusCode);
        using var operatorRoute = await fixture.SendAsync(HttpMethod.Get, "/api/ops/inventory", stranger);
        Assert.Equal(HttpStatusCode.Forbidden, operatorRoute.StatusCode);
        using var privateServiceRoute = await fixture.SendAsync(HttpMethod.Post, "/internal/catalog/prices", owner,
            new { productIds = new[] { product } });
        Assert.Equal(HttpStatusCode.NotFound, privateServiceRoute.StatusCode);
        Assert.Equal(HttpStatusCode.Unauthorized, await fixture.PrivateCatalogStatusAsync(owner, product));

        foreach (var database in new[] { "catalog", "orders", "inventory", "payment" })
        {
            Assert.Equal(database, await fixture.ScalarAsync<string>(database, "SELECT current_database()::text"));
            Assert.Equal(database, await fixture.ScalarAsync<string>(database, "SELECT current_user::text"));
            Assert.True(await fixture.ScalarAsync<bool>(database, """
                SELECT NOT rolsuper FROM pg_roles WHERE rolname = current_user
                """));
            Assert.Equal(1L, await fixture.ScalarAsync<long>(database, """
                SELECT count(*) FROM "__EFMigrationsHistory"
                """));
        }
        Assert.False(await fixture.ScalarAsync<bool>("catalog", """
            SELECT to_regclass('public."Orders"') IS NOT NULL
            """));
        Assert.False(await fixture.ScalarAsync<bool>("orders", """
            SELECT to_regclass('public."PaymentAttempts"') IS NOT NULL
            """));
    }

    [CommerceFact]
    public async Task CM09_ExportsTheSameTraceFromAllFourServices()
    {
        var product = await fixture.ProductAsync(await fixture.OperatorAsync(), available: 1);
        var customer = await fixture.CustomerAsync();
        var traceId = ActivityTraceId.CreateRandom().ToHexString();
        var parentId = ActivitySpanId.CreateRandom().ToHexString();

        var order = await fixture.CheckoutAsync(customer, product, traceParent: $"00-{traceId}-{parentId}-01");
        await fixture.WaitForOrderAsync(customer, order, "Confirmed");
        await fixture.WaitForTraceAsync(traceId);
        output.WriteLine($"OTLP shared trace {traceId} appeared in Catalog, Orders, Inventory, and PaymentSandbox.");
    }

    private Task<long> PaymentAttemptsAsync(Guid order) => fixture.ScalarAsync<long>("payment", """
        SELECT count(*) FROM "PaymentAttempts" WHERE "OrderId" = @order
        """, ("order", order));

    private Task<string> PaymentStateAsync(Guid order) => fixture.ScalarAsync<string>("payment", """
        SELECT "State" FROM "PaymentAttempts" WHERE "OrderId" = @order
        """, ("order", order));

    private Task<string> ReservationStateAsync(Guid order) => fixture.ScalarAsync<string>("inventory", """
        SELECT "State" FROM "Reservations" WHERE "OrderId" = @order
        """, ("order", order));

    private Task<int> OutboxStateAsync(Guid eventId) => fixture.ScalarAsync<int>("orders", """
        SELECT "State" FROM "OutboxMessages" WHERE "EventId" = @event
        """, ("event", eventId));

    private Task<long> OrdersInboxCountAsync(Guid eventId) => fixture.ScalarAsync<long>("orders", """
        SELECT count(*) FROM "InboxMessages" WHERE "EventId" = @event
        """, ("event", eventId));

    private async Task AssertStockAsync(Guid product, long available)
    {
        Assert.Equal(available, await fixture.ScalarAsync<long>("inventory", """
            SELECT "AvailableQty" FROM "Stock" WHERE "ProductId" = @product
            """, ("product", product)));
        Assert.Equal(0L, await fixture.ScalarAsync<long>("inventory", """
            SELECT "ReservedQty" FROM "Stock" WHERE "ProductId" = @product
            """, ("product", product)));
    }

    private async Task<EventEnvelope> ReadOutboxAsync(string database, Guid order, string type)
    {
        var json = await fixture.ScalarAsync<string>(database, """
            SELECT "Payload"::text FROM "OutboxMessages" WHERE "CorrelationId" = @order AND "Type" = @type
            ORDER BY "OccurredAt" LIMIT 1
            """, ("order", order), ("type", type));
        return JsonSerializer.Deserialize<EventEnvelope>(json, EventEnvelope.Json)
            ?? throw new InvalidOperationException("Outbox event was empty.");
    }

    private async Task PublishAndWaitAsync(string database, EventEnvelope envelope)
    {
        await fixture.PublishAsync(envelope);
        await CommerceFixture.EventuallyAsync(async () => await fixture.ScalarAsync<long>(database, """
            SELECT count(*) FROM "InboxMessages" WHERE "EventId" = @id
            """, ("id", envelope.EventId)) == 1, $"inbox receipt for {envelope.Type}");
    }

    private async Task ExpirePaymentStepAsync(Guid order, bool exhaustRetries)
    {
        var skipped = await fixture.ScalarAsync<int>("orders", """
            UPDATE "Sagas" SET "Retries" = CASE WHEN @exhaust THEN 3 ELSE "Retries" END,
                "DeadlineAt" = now() - interval '1 second'
            WHERE "OrderId" = @order AND "Step" = 'AwaitingPayment' RETURNING 1
            """, ("order", order), ("exhaust", exhaustRetries));
        Assert.Equal(1, skipped);
    }

    private static void AssertInOrder(string[] history, params string[] events)
    {
        var position = -1;
        foreach (var item in events)
        {
            position = Array.FindIndex(history, position + 1, entry => entry == item);
            Assert.True(position >= 0, $"Missing {item} in event history: {string.Join(", ", history)}.");
        }
    }

    private static string TamperSignature(string token)
    {
        var parts = token.Split('.');
        parts[2] = (parts[2][0] == 'A' ? 'B' : 'A') + parts[2][1..];
        return string.Join('.', parts);
    }
}
