using CommerceMesh.Contracts;
using Microsoft.Extensions.Diagnostics.HealthChecks;
using RabbitMQ.Client;

namespace CommerceMesh.Infrastructure;

internal sealed class BrokerTopology(IConfiguration config, string service) : IHealthCheck
{
    public const string Exchange = "commercemesh.v1";
    private const string DeadExchange = "commercemesh.dead.v1";
    private readonly ConnectionFactory factory = new()
    {
        Uri = new Uri(config.Required("Broker:Uri")),
        AutomaticRecoveryEnabled = false,
        RequestedConnectionTimeout = TimeSpan.FromSeconds(5),
        RequestedHeartbeat = TimeSpan.FromSeconds(15)
    };

    public string Queue => $"commercemesh.{service}.v1";
    public Task<IConnection> ConnectAsync(CancellationToken ct) => factory.CreateConnectionAsync(service, ct);

    public static IReadOnlyList<string> Routes(string consumer) => consumer switch
    {
        "inventory" => [nameof(ReserveStock), nameof(CommitReservation), nameof(ReleaseReservation)],
        "payment" => [nameof(ChargeSandbox), nameof(RefundSandbox)],
        "orders" => [nameof(OrderCreated), nameof(StockReserved), nameof(StockRejected), nameof(PaymentSucceeded),
            nameof(PaymentFailed), nameof(ReservationCommitted), nameof(ReservationCommitRejected),
            nameof(ReservationReleased), nameof(PaymentRefunded)],
        _ => throw new ArgumentException("Unknown broker consumer.", nameof(consumer))
    };

    public static async Task DeclareAsync(IChannel channel, CancellationToken ct)
    {
        await channel.ExchangeDeclareAsync(Exchange, ExchangeType.Direct, durable: true, cancellationToken: ct);
        await channel.ExchangeDeclareAsync(DeadExchange, ExchangeType.Direct, durable: true, cancellationToken: ct);
        foreach (var consumer in new[] { "orders", "inventory", "payment" })
        {
            var queue = $"commercemesh.{consumer}.v1";
            await channel.QueueDeclareAsync(queue, durable: true, exclusive: false, autoDelete: false,
                new Dictionary<string, object?>
                {
                    ["x-queue-type"] = "quorum",
                    ["x-dead-letter-exchange"] = DeadExchange,
                    ["x-dead-letter-routing-key"] = queue,
                    ["x-overflow"] = "reject-publish",
                    ["x-delivery-limit"] = 20
                }, cancellationToken: ct);
            await channel.QueueDeclareAsync(queue + ".dead", durable: true, exclusive: false, autoDelete: false,
                cancellationToken: ct);
            await channel.QueueBindAsync(queue + ".dead", DeadExchange, queue, cancellationToken: ct);
            foreach (var type in Routes(consumer))
                await channel.QueueBindAsync(queue, Exchange, type, cancellationToken: ct);
        }
    }

    public async Task<HealthCheckResult> CheckHealthAsync(HealthCheckContext context, CancellationToken cancellationToken)
    {
        try
        {
            await using var connection = await ConnectAsync(cancellationToken);
            await using var channel = await connection.CreateChannelAsync(cancellationToken: cancellationToken);
            await channel.QueueDeclarePassiveAsync(Queue, cancellationToken);
            return HealthCheckResult.Healthy();
        }
        catch (Exception exception) when (exception is not OperationCanceledException)
        {
            return HealthCheckResult.Unhealthy("Messaging topology is unavailable.");
        }
    }
}
