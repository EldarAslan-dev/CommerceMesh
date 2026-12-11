using System.Diagnostics;
using System.Text;
using Microsoft.EntityFrameworkCore;
using RabbitMQ.Client;

namespace CommerceMesh.Infrastructure;

internal sealed class OutboxWorker<T>(
    IServiceScopeFactory scopes, BrokerTopology broker, TimeProvider clock, ILogger<OutboxWorker<T>> logger)
    : BackgroundService where T : MessagingDbContext
{
    private static readonly TimeSpan[] Delays =
        [TimeSpan.FromSeconds(30), TimeSpan.FromMinutes(2), TimeSpan.FromMinutes(10)];

    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        while (!stoppingToken.IsCancellationRequested)
        {
            try
            {
                await using var connection = await broker.ConnectAsync(stoppingToken);
                await using var channel = await connection.CreateChannelAsync(new CreateChannelOptions(true, true), stoppingToken);
                await BrokerTopology.DeclareAsync(channel, stoppingToken);
                while (channel.IsOpen && !stoppingToken.IsCancellationRequested)
                {
                    var message = await LeaseAsync(stoppingToken);
                    if (message is null)
                    {
                        await Task.Delay(TimeSpan.FromMilliseconds(400), stoppingToken);
                        continue;
                    }
                    var published = await PublishAsync(channel, message, stoppingToken);
                    await FinishAsync(message, published, stoppingToken);
                }
            }
            catch (Exception error) when (!stoppingToken.IsCancellationRequested)
            {
                logger.LogWarning("Outbox will reconnect after {ErrorType}", error.GetType().Name);
                await Task.Delay(TimeSpan.FromSeconds(2), stoppingToken);
            }
        }
    }

    private async Task<OutboxMessage?> LeaseAsync(CancellationToken ct)
    {
        await using var scope = scopes.CreateAsyncScope();
        var db = scope.ServiceProvider.GetRequiredService<T>();
        await using var transaction = await db.Database.BeginTransactionAsync(ct);
        var now = clock.GetUtcNow();
        var rows = await db.Outbox.FromSqlInterpolated($"""
            SELECT * FROM "OutboxMessages"
            WHERE "State" = {(int)OutboxState.Pending} AND "NextAttemptAt" <= {now}
              AND ("LeaseUntil" IS NULL OR "LeaseUntil" <= {now})
            ORDER BY "NextAttemptAt", "OccurredAt", "EventId" LIMIT 1 FOR UPDATE SKIP LOCKED
            """).ToListAsync(ct);
        var message = rows.SingleOrDefault();
        if (message is null)
            return null;
        message.LeaseId = Guid.NewGuid();
        message.LeaseUntil = now.AddSeconds(30);
        await db.SaveChangesAsync(ct);
        await transaction.CommitAsync(ct);
        return message;
    }

    private async Task<bool> PublishAsync(IChannel channel, OutboxMessage message, CancellationToken ct)
    {
        ActivityContext.TryParse(message.TraceParent, message.TraceState, false, out var parent);
        using var activity = Platform.Activities.StartActivity($"publish {message.Type}", ActivityKind.Producer, parent);
        activity?.SetTag("commerce.order_id", message.CorrelationId);
        using var bounded = CancellationTokenSource.CreateLinkedTokenSource(ct);
        bounded.CancelAfter(TimeSpan.FromSeconds(10));
        try
        {
            var headers = new Dictionary<string, object?>();
            if ((activity?.Id ?? message.TraceParent) is { } parentHeader)
                headers["traceparent"] = parentHeader;
            if ((activity?.TraceStateString ?? message.TraceState) is { } stateHeader)
                headers["tracestate"] = stateHeader;
            var properties = new BasicProperties
            {
                MessageId = message.EventId.ToString(), CorrelationId = message.CorrelationId.ToString(),
                Type = message.Type, ContentType = "application/json", Persistent = true, Headers = headers
            };
            await channel.BasicPublishAsync(BrokerTopology.Exchange, message.Type, mandatory: true, properties,
                Encoding.UTF8.GetBytes(message.Payload), bounded.Token);
            return true;
        }
        catch (Exception error) when (!ct.IsCancellationRequested)
        {
            logger.LogWarning("Outbox publish {EventId} failed with {ErrorType}", message.EventId, error.GetType().Name);
            return false;
        }
    }

    private async Task FinishAsync(OutboxMessage leased, bool published, CancellationToken ct)
    {
        await using var scope = scopes.CreateAsyncScope();
        var db = scope.ServiceProvider.GetRequiredService<T>();
        var attempts = leased.Attempts + 1;
        var state = published ? OutboxState.Published :
            attempts > Delays.Length ? OutboxState.DeadLetter : OutboxState.Pending;
        var next = clock.GetUtcNow() + (state == OutboxState.Pending ? Delays[attempts - 1] : TimeSpan.Zero);
        await db.Outbox.Where(row => row.EventId == leased.EventId && row.LeaseId == leased.LeaseId)
            .ExecuteUpdateAsync(updates => updates.SetProperty(row => row.State, state)
                .SetProperty(row => row.Attempts, attempts).SetProperty(row => row.NextAttemptAt, next)
                .SetProperty(row => row.LeaseId, (Guid?)null).SetProperty(row => row.LeaseUntil, (DateTimeOffset?)null), ct);
    }
}
