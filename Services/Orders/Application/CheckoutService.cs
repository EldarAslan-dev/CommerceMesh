using CommerceMesh.Contracts;
using CommerceMesh.Infrastructure;
using CommerceMesh.Orders.Domain;
using CommerceMesh.Orders.Persistence;
using Microsoft.EntityFrameworkCore;
using Npgsql;

namespace CommerceMesh.Orders.Application;

internal sealed class CheckoutService(OrdersDbContext db, ICatalogPricing catalog, TimeProvider clock) : ICheckoutService
{
    public async Task<Result<CheckoutResponse>> CreateAsync(Guid customerId, string key, CheckoutRequest request, CancellationToken ct)
    {
        if (!CheckoutRules.IsIdempotencyKeyValid(key) || CheckoutRules.Normalize(request) is not { } lines ||
            request.SandboxPaymentScenario is not { } scenario)
            return Result<CheckoutResponse>.Fail(400, "Supply a valid idempotency key, payment scenario, and 1–20 lines with quantities 1–99.");

        var hash = CheckoutRules.Hash(lines, scenario);
        if (await ReplayAsync(customerId, key, hash, ct) is { } replay)
            return replay;

        var prices = await catalog.GetPricesAsync(lines, ct);
        if (prices is null)
            return Result<CheckoutResponse>.Fail(503, "Catalog pricing is temporarily unavailable.");
        if (prices.Count != lines.Length ||
            !lines.Select(line => line.ProductId).ToHashSet().SetEquals(prices.Select(price => price.ProductId)))
            return Result<CheckoutResponse>.Fail(422, "One or more products are unavailable.");
        if (prices.Any(price => price.Currency != "AZN" || price.PriceMinor < 0 || string.IsNullOrWhiteSpace(price.Name)))
            return Result<CheckoutResponse>.Fail(503, "Catalog returned invalid pricing.");

        var pricesById = prices.ToDictionary(price => price.ProductId);
        var now = clock.GetUtcNow();
        var orderId = Guid.NewGuid();
        List<OrderLine> snapshots;
        long total;
        try
        {
            snapshots = lines.Select(line =>
            {
                var price = pricesById[line.ProductId];
                return new OrderLine
                {
                    OrderId = orderId, ProductId = line.ProductId, NameSnapshot = price.Name,
                    UnitPriceMinor = price.PriceMinor, Qty = line.Quantity,
                    LineTotalMinor = checked(price.PriceMinor * line.Quantity), CreatedAt = now
                };
            }).ToList();
            total = snapshots.Sum(line => line.LineTotalMinor);
        }
        catch (OverflowException)
        {
            return Result<CheckoutResponse>.Fail(422, "Order total exceeds the supported amount.");
        }

        var created = EventEnvelope.Create(orderId, new OrderCreated(orderId, total));
        var order = new Order
        {
            Id = orderId, CustomerId = customerId, TotalMinor = total, Scenario = scenario, Lines = snapshots, CreatedAt = now
        };
        db.Orders.Add(order);
        db.Sagas.Add(new SagaState { Order = order, OrderId = orderId, DeadlineAt = now + SagaOrchestrator.StepTimeout, Sequence = 1 });
        db.SagaEvents.Add(new SagaEvent
        {
            OrderId = orderId, Sequence = 1, Type = created.Type, CreatedAt = now, CorrelationId = orderId, EventId = created.EventId
        });
        db.Idempotency.Add(new IdempotencyRecord { CustomerId = customerId, Key = key, RequestHash = hash, OrderId = orderId });
        db.Enqueue(created);
        db.Enqueue(EventEnvelope.Create(orderId, new ReserveStock(orderId, lines), created.EventId));
        try
        {
            await db.SaveChangesAsync(ct);
        }
        catch (DbUpdateException error) when (error.InnerException is PostgresException
            { SqlState: PostgresErrorCodes.UniqueViolation, ConstraintName: "PK_IdempotencyRecords" })
        {
            db.ChangeTracker.Clear();
            return await ReplayAsync(customerId, key, hash, ct)
                ?? Result<CheckoutResponse>.Fail(409, "The idempotency key was used concurrently.");
        }
        return Result<CheckoutResponse>.Ok(new CheckoutResponse(orderId, OrderStatus.Pending, total));
    }

    private async Task<Result<CheckoutResponse>?> ReplayAsync(Guid customerId, string key, string hash, CancellationToken ct)
    {
        var previous = await (from record in db.Idempotency.AsNoTracking()
            join order in db.Orders.AsNoTracking() on record.OrderId equals order.Id
            where record.CustomerId == customerId && record.Key == key
            select new { record.RequestHash, order.Id, order.TotalMinor }).SingleOrDefaultAsync(ct);
        if (previous is null)
            return null;
        return previous.RequestHash == hash
            ? Result<CheckoutResponse>.Ok(new CheckoutResponse(previous.Id, OrderStatus.Pending, previous.TotalMinor))
            : Result<CheckoutResponse>.Fail(409, "The idempotency key belongs to a different request.", "idempotency_conflict");
    }
}
