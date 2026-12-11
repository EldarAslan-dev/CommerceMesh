using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Net.Sockets;
using System.Security.Cryptography;
using System.Text.Json;
using CommerceMesh.Contracts;
using Npgsql;
using RabbitMQ.Client;
using Testcontainers.PostgreSql;
using Testcontainers.RabbitMq;
using Xunit;

namespace CommerceMesh.Tests.IntegrationTests;

public sealed class CommerceFixture : IAsyncLifetime
{
    private static readonly string[] Databases = ["catalog", "orders", "inventory", "payment"];
    private readonly Dictionary<string, PostgreSqlContainer> databases = new();
    private readonly Dictionary<string, string> appConnections = new();
    private readonly Dictionary<string, ServiceProcess> services = new();
    private readonly RabbitMqContainer broker = new RabbitMqBuilder("rabbitmq:4.2.5-management")
        .WithUsername("commerce")
        .WithPassword(RandomSecret())
        .Build();
    private TraceCollector? collector;
    private HttpClient? http;
    private IConnection? brokerConnection;
    private Dictionary<string, string> addresses = new();

    public async Task InitializeAsync()
    {
        foreach (var name in Databases)
            databases.Add(name, new PostgreSqlBuilder("postgres:16.14-alpine")
                .WithDatabase(name).WithUsername("commerce_admin").WithPassword(RandomSecret()).Build());

        await Task.WhenAll(databases.Values.Select(db => db.StartAsync()).Append(broker.StartAsync()));
        foreach (var name in Databases)
            appConnections.Add(name, await CreateDatabaseOwnerAsync(name, databases[name].GetConnectionString()));
        var policy = await broker.ExecAsync(["rabbitmqctl", "set_policy", "-p", "/", "--apply-to", "quorum_queues",
            "commercemesh-dlx", "^commercemesh[.](orders|inventory|payment)[.]v1$", "{\"dead-letter-strategy\":\"at-least-once\"}"]);
        Assert.True(policy.ExitCode == 0, $"RabbitMQ dead-letter policy was rejected with exit code {policy.ExitCode}.");
        brokerConnection = await new ConnectionFactory { Uri = new Uri(broker.GetConnectionString()) }.CreateConnectionAsync();

        var repo = FindRepo();
        var address = Databases.Append("gateway").Append("collector").ToDictionary(name => name, _ => LoopbackUrl());
        addresses = address;
        collector = new TraceCollector(address["collector"]);
        await collector.StartAsync();
        http = new HttpClient { BaseAddress = new Uri(address["gateway"]), Timeout = TimeSpan.FromSeconds(10) };
        var jwt = RandomSecret();
        var catalogKey = RandomSecret();
        var inventoryKey = RandomSecret();

        foreach (var (name, assembly) in new[]
        {
            ("catalog", "Catalog"), ("orders", "Orders"), ("inventory", "Inventory"),
            ("payment", "PaymentSandbox"), ("gateway", "Gateway")
        })
        {
            var path = name == "gateway" ? Path.Combine(repo, "Gateway") : Path.Combine(repo, "Services", assembly);
            var configuration = new DirectoryInfo(AppContext.BaseDirectory).Parent!.Name;
            var file = Path.Combine(path, "bin", configuration, "net10.0", assembly + ".dll");
            var environment = new Dictionary<string, string>
            {
                ["ASPNETCORE_ENVIRONMENT"] = "Development",
                ["DOTNET_ENVIRONMENT"] = "Development",
                ["ASPNETCORE_URLS"] = address[name],
                ["Jwt__Key"] = jwt,
                ["Jwt__Issuer"] = "CommerceMesh.Integration",
                ["Jwt__Audience"] = "CommerceMesh.Integration",
                ["Broker__Uri"] = broker.GetConnectionString(),
                ["Internal__Key"] = name == "inventory" ? inventoryKey : catalogKey,
                ["Internal__CatalogKey"] = catalogKey,
                ["Internal__InventoryKey"] = inventoryKey,
                ["Services__Catalog"] = address["catalog"],
                ["Services__Orders"] = address["orders"],
                ["Services__Inventory"] = address["inventory"],
                ["Services__Payment"] = address["payment"],
                ["Services__PaymentSandbox"] = address["payment"],
                ["Seed__OperatorEmail"] = OperatorEmail,
                ["Seed__OperatorPassword"] = OperatorPassword,
                ["OTEL_EXPORTER_OTLP_ENDPOINT"] = address["collector"],
                ["OTEL_EXPORTER_OTLP_PROTOCOL"] = "http/protobuf",
                ["Logging__LogLevel__Default"] = "Warning"
            };
            if (appConnections.TryGetValue(name, out var database))
                environment["ConnectionStrings__Database"] = database;
            services.Add(name, new ServiceProcess(name, file, environment));
        }

        try
        {
            await Task.WhenAll(Databases.Select(name => services[name].CommandAsync("--migrate")));
            await services["orders"].CommandAsync("--seed");
            foreach (var service in services.Values)
                service.Start();
            await EventuallyAsync(async () =>
            {
                try
                {
                    using var response = await http.GetAsync("/health/ready");
                    return response.IsSuccessStatusCode;
                }
                catch (HttpRequestException)
                {
                    return false;
                }
            }, "gateway readiness", TimeSpan.FromSeconds(60));
        }
        catch (Exception error)
        {
            throw new InvalidOperationException("Service startup failed." + Environment.NewLine + string.Join(Environment.NewLine,
                services.Select(pair => $"{pair.Key}: {pair.Value.Diagnostics}")), error);
        }
    }

    public async Task DisposeAsync()
    {
        foreach (var service in services.Values.Reverse())
            service.Dispose();
        if (brokerConnection is not null)
            await brokerConnection.DisposeAsync();
        if (collector is not null)
            await collector.DisposeAsync();
        http?.Dispose();
        await Task.WhenAll(databases.Values.Select(db => db.DisposeAsync().AsTask()).Append(broker.DisposeAsync().AsTask()));
    }

    private string OperatorEmail { get; } = $"operator-{Guid.NewGuid():N}@example.test";
    private string OperatorPassword { get; } = RandomSecret();

    public Task<string> OperatorAsync() => AccessTokenAsync("login", new { email = OperatorEmail, password = OperatorPassword }, HttpStatusCode.OK);

    public Task<string> CustomerAsync() => AccessTokenAsync("register",
        new { fullName = "Acceptance Customer", email = $"customer-{Guid.NewGuid():N}@example.test", password = RandomSecret() },
        HttpStatusCode.Created);

    public async Task<Guid> ProductAsync(string token, int available = 0)
    {
        using var response = await SendAsync(HttpMethod.Post, "/api/ops/catalog/products", token,
            new { sku = $"test-{Guid.NewGuid():N}", name = "Acceptance product", description = "Test inventory", priceMinor = 2450 });
        var product = (await JsonAsync(response, HttpStatusCode.Created)).GetProperty("id").GetGuid();
        if (available != 0)
        {
            using var adjustment = await SendAsync(HttpMethod.Post, "/api/ops/inventory/adjust", token,
                new { productId = product, delta = available, reason = "Acceptance stock initialization", expectedVersion = 0 });
            var stock = await JsonAsync(adjustment, HttpStatusCode.OK);
            Assert.Equal(available, stock.GetProperty("availableQty").GetInt32());
        }
        return product;
    }

    public async Task<Guid> CheckoutAsync(string token, Guid product, string scenario = "Success", string? key = null, string? traceParent = null)
    {
        using var response = await SendAsync(HttpMethod.Post, "/api/orders", token,
            new { lines = new[] { new { productId = product, quantity = 1 } }, sandboxPaymentScenario = scenario },
            key ?? Guid.NewGuid().ToString(), traceParent);
        var body = await JsonAsync(response, HttpStatusCode.Accepted);
        Assert.Equal("Pending", body.GetProperty("status").GetString());
        Assert.Equal(2450, body.GetProperty("totalMinor").GetInt64());
        return body.GetProperty("id").GetGuid();
    }

    public async Task<HttpResponseMessage> SendAsync(HttpMethod method, string path, string? token = null,
        object? body = null, string? key = null, string? traceParent = null)
    {
        using var request = new HttpRequestMessage(method, path);
        if (token is not null)
            request.Headers.Authorization = new AuthenticationHeaderValue("Bearer", token);
        if (body is not null)
            request.Content = JsonContent.Create(body);
        if (key is not null)
            request.Headers.Add("Idempotency-Key", key);
        if (traceParent is not null)
            request.Headers.Add("traceparent", traceParent);
        return await (http ?? throw new InvalidOperationException("Fixture is not started.")).SendAsync(request);
    }

    public async Task<HttpStatusCode> PrivateCatalogStatusAsync(string bearerToken, Guid product)
    {
        using var client = new HttpClient { BaseAddress = new Uri(addresses["catalog"]), Timeout = TimeSpan.FromSeconds(5) };
        using var request = new HttpRequestMessage(HttpMethod.Post, "/internal/catalog/prices");
        request.Headers.Authorization = new AuthenticationHeaderValue("Bearer", bearerToken);
        request.Content = JsonContent.Create(new { productIds = new[] { product } });
        using var response = await client.SendAsync(request);
        return response.StatusCode;
    }

    public static async Task<JsonElement> JsonAsync(HttpResponseMessage response, HttpStatusCode expected)
    {
        var body = await response.Content.ReadAsStringAsync();
        Assert.True(response.StatusCode == expected,
            $"HTTP {response.StatusCode}, expected {expected}. {ErrorSummary(body)}");
        using var json = JsonDocument.Parse(body);
        return json.RootElement.Clone();
    }

    private static string ErrorSummary(string body)
    {
        try
        {
            using var json = JsonDocument.Parse(body);
            if (json.RootElement.ValueKind == JsonValueKind.Object &&
                json.RootElement.TryGetProperty("code", out var code) &&
                json.RootElement.TryGetProperty("traceId", out var traceId))
                return $"Problem code {code}; trace ID {traceId}.";
        }
        catch (JsonException)
        {
            return "Response body is not JSON.";
        }
        return string.Empty;
    }

    public async Task<JsonElement> OrderAsync(string customer, Guid order)
    {
        using var response = await SendAsync(HttpMethod.Get, $"/api/orders/{order}", customer);
        return await JsonAsync(response, HttpStatusCode.OK);
    }

    public Task WaitForOrderAsync(string customer, Guid order, string status) =>
        EventuallyAsync(async () => (await OrderAsync(customer, order)).GetProperty("status").GetString() == status, $"order status {status}");

    public async Task<string[]> TimelineAsync(string customer, Guid order)
    {
        using var response = await SendAsync(HttpMethod.Get, $"/api/orders/{order}/timeline?pageSize=100", customer);
        var body = await JsonAsync(response, HttpStatusCode.OK);
        var items = body.ValueKind == JsonValueKind.Array ? body : body.GetProperty("items");
        return items.EnumerateArray().Select(entry => entry.GetProperty("type").GetString()!).ToArray();
    }

    public void Stop(string service) => services[service].Stop();
    public void Start(string service) => services[service].Start();
    public Task RunServiceCommandAsync(string service, params string[] arguments) => services[service].CommandAsync(arguments);

    internal ServiceProcess InventoryReplica() => services["inventory"].CreateReplica(LoopbackUrl());

    public async Task WaitForInventoryConsumersAsync(uint count)
    {
        var connection = brokerConnection ?? throw new InvalidOperationException("Broker is not started.");
        await using var channel = await connection.CreateChannelAsync();
        await EventuallyAsync(async () => (await channel.QueueDeclarePassiveAsync("commercemesh.inventory.v1")).ConsumerCount >= count,
            $"{count} inventory consumers");
    }

    public async Task<T> WhileStockLockedAsync<T>(Guid productId, Func<Task<T>> work)
    {
        await using var connection = new NpgsqlConnection(appConnections["inventory"]);
        await connection.OpenAsync();
        await using var transaction = await connection.BeginTransactionAsync();
        await using var command = new NpgsqlCommand("""
            SELECT "ProductId" FROM "Stock" WHERE "ProductId" = @product FOR UPDATE
            """, connection, transaction);
        command.Parameters.AddWithValue("product", productId);
        Assert.Equal(productId, await command.ExecuteScalarAsync());
        var result = await work();
        await transaction.CommitAsync();
        return result;
    }

    public async Task SetBrokerRunningAsync(bool running)
    {
        var command = running ? "start_app" : "stop_app";
        var result = await broker.ExecAsync(["rabbitmqctl", command]);
        Assert.True(result.ExitCode == 0, $"RabbitMQ {command} exited with {result.ExitCode}.");
    }

    public Task PublishAsync(EventEnvelope envelope) => PublishAsync(envelope, "commercemesh.v1", envelope.Type);

    public Task PublishToOrdersDeadLetterAsync(EventEnvelope envelope) =>
        PublishAsync(envelope, "", "commercemesh.orders.v1.dead");

    private async Task PublishAsync(EventEnvelope envelope, string exchange, string routingKey)
    {
        var connection = brokerConnection ?? throw new InvalidOperationException("Broker is not started.");
        await EventuallyAsync(() => Task.FromResult(connection.IsOpen), "test broker connection to recover");
        await using var channel = await connection.CreateChannelAsync(new CreateChannelOptions(true, true));
        await channel.BasicPublishAsync(exchange, routingKey, true,
            new BasicProperties
            {
                ContentType = "application/json", Persistent = true, MessageId = envelope.EventId.ToString(),
                Type = envelope.Type, CorrelationId = envelope.CorrelationId.ToString()
            },
            JsonSerializer.SerializeToUtf8Bytes(envelope, EventEnvelope.Json));
    }

    public async Task<uint> OrdersDeadLetterCountAsync()
    {
        var connection = brokerConnection ?? throw new InvalidOperationException("Broker is not started.");
        await EventuallyAsync(() => Task.FromResult(connection.IsOpen), "test broker connection to recover");
        await using var channel = await connection.CreateChannelAsync();
        return (await channel.QueueDeclarePassiveAsync("commercemesh.orders.v1.dead")).MessageCount;
    }

    public async Task<T> ScalarAsync<T>(string database, string sql, params (string Name, object Value)[] parameters)
    {
        await using var connection = new NpgsqlConnection(appConnections[database]);
        await connection.OpenAsync();
        await using var command = new NpgsqlCommand(sql, connection);
        foreach (var (name, value) in parameters)
            command.Parameters.AddWithValue(name, value);
        var valueRead = await command.ExecuteScalarAsync();
        return valueRead is T valueAs ? valueAs : throw new InvalidOperationException($"Expected {typeof(T).Name} in {database}.");
    }

    public Task WaitForTraceAsync(string traceId) => EventuallyAsync(
        () => Task.FromResult(new[] { "commercemesh-catalog", "commercemesh-orders", "commercemesh-inventory", "commercemesh-payment" }.All(service =>
            collector?.Received(service, traceId) == true)), "one shared OTLP trace across four services", TimeSpan.FromSeconds(35));

    public static async Task EventuallyAsync(Func<Task<bool>> condition, string description, TimeSpan? maxWait = null)
    {
        using var timeout = new CancellationTokenSource(maxWait ?? TimeSpan.FromSeconds(25));
        try
        {
            while (!await condition())
                await Task.Delay(TimeSpan.FromMilliseconds(200), timeout.Token);
        }
        catch (OperationCanceledException) when (timeout.IsCancellationRequested)
        {
            Assert.Fail($"Timed out waiting for {description}.");
        }
    }

    private async Task<string> AccessTokenAsync(string action, object body, HttpStatusCode status)
    {
        using var response = await SendAsync(HttpMethod.Post, $"/api/auth/{action}", body: body);
        if ((int)response.StatusCode >= 500)
            throw new InvalidOperationException($"Auth returned HTTP {(int)response.StatusCode}."
                + Environment.NewLine + services["gateway"].Diagnostics + Environment.NewLine + services["orders"].Diagnostics);
        return (await JsonAsync(response, status)).GetProperty("accessToken").GetString()
            ?? throw new InvalidOperationException("Auth response did not include a token.");
    }

    private static string RandomSecret() => Convert.ToHexString(RandomNumberGenerator.GetBytes(24));

    private static async Task<string> CreateDatabaseOwnerAsync(string name, string administrator)
    {
        var password = RandomSecret();
        await using var connection = new NpgsqlConnection(administrator);
        await connection.OpenAsync();
        // The name comes from Databases and the password is generated as hexadecimal.
        await using var command = new NpgsqlCommand($"""
            CREATE ROLE "{name}" LOGIN NOSUPERUSER PASSWORD '{password}';
            ALTER DATABASE "{name}" OWNER TO "{name}";
            """, connection);
        await command.ExecuteNonQueryAsync();
        return new NpgsqlConnectionStringBuilder(administrator) { Username = name, Password = password }.ConnectionString;
    }

    private static string LoopbackUrl()
    {
        using var socket = new Socket(AddressFamily.InterNetwork, SocketType.Stream, ProtocolType.Tcp);
        socket.Bind(new IPEndPoint(IPAddress.Loopback, 0));
        return $"http://127.0.0.1:{((IPEndPoint)socket.LocalEndPoint!).Port}/";
    }

    private static string FindRepo()
    {
        for (var directory = new DirectoryInfo(AppContext.BaseDirectory); directory is not null; directory = directory.Parent)
        {
            if (File.Exists(Path.Combine(directory.FullName, "CommerceMesh.slnx")))
                return directory.FullName;
        }
        throw new InvalidOperationException("Missing CommerceMesh.slnx above the test directory.");
    }
}
