using System.Diagnostics;
using System.Text;
using System.Text.Json;
using CommerceMesh.Contracts;
using Microsoft.EntityFrameworkCore;
using RabbitMQ.Client;
using RabbitMQ.Client.Events;

namespace CommerceMesh.Infrastructure;

internal sealed class InboxConsumer<T>(
    IServiceScopeFactory scopes, BrokerTopology broker, TimeProvider clock, ILogger<InboxConsumer<T>> logger)
    : BackgroundService where T : MessagingDbContext
{
    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        while (!stoppingToken.IsCancellationRequested)
        {
            try
            {
                await using var connection = await broker.ConnectAsync(stoppingToken);
                await using var channel = await connection.CreateChannelAsync(cancellationToken: stoppingToken);
                await BrokerTopology.DeclareAsync(channel, stoppingToken);
                await channel.BasicQosAsync(0, 1, false, stoppingToken);
                var consumer = new AsyncEventingBasicConsumer(channel);
                consumer.ReceivedAsync += (_, delivery) => ConsumeAsync(channel, delivery, stoppingToken);
                await channel.BasicConsumeAsync(broker.Queue, false, consumer, stoppingToken);
                while (channel.IsOpen)
                    await Task.Delay(TimeSpan.FromSeconds(1), stoppingToken);
            }
            catch (Exception error) when (!stoppingToken.IsCancellationRequested)
            {
                logger.LogWarning("Consumer {Queue} will reconnect after {ErrorType}", broker.Queue, error.GetType().Name);
                await Task.Delay(TimeSpan.FromSeconds(2), stoppingToken);
            }
        }
    }

    private async Task ConsumeAsync(IChannel channel, BasicDeliverEventArgs delivery, CancellationToken ct)
    {
        var headers = delivery.BasicProperties.Headers;
        ActivityContext.TryParse(Header(headers, "traceparent"), Header(headers, "tracestate"), true, out var parent);
        using var activity = Platform.Activities.StartActivity($"consume {delivery.RoutingKey}", ActivityKind.Consumer, parent);
        try
        {
            if (delivery.Body.Length > 64 * 1024)
                throw new JsonException("Event exceeds its size limit.");
            var envelope = JsonSerializer.Deserialize<EventEnvelope>(delivery.Body.Span, EventEnvelope.Json);
            if (envelope is null || envelope.Version != EventEnvelope.CurrentVersion || envelope.EventId == Guid.Empty ||
                envelope.CorrelationId == Guid.Empty || envelope.Type != delivery.RoutingKey ||
                envelope.Payload.ValueKind != JsonValueKind.Object ||
                !envelope.Payload.TryGetProperty("orderId", out var orderId) ||
                orderId.ValueKind != JsonValueKind.String || !orderId.TryGetGuid(out var correlation) ||
                correlation != envelope.CorrelationId)
                throw new JsonException("Invalid event envelope.");
            activity?.SetTag("commerce.order_id", envelope.CorrelationId);
            await ProcessAsync(envelope, ct);
            await channel.BasicAckAsync(delivery.DeliveryTag, false, ct);
        }
        catch (JsonException)
        {
            await channel.BasicRejectAsync(delivery.DeliveryTag, false, ct);
        }
        catch (Exception error) when (!ct.IsCancellationRequested)
        {
            logger.LogWarning("Delivery {MessageId} failed with {ErrorType}", delivery.BasicProperties.MessageId,
                error.GetType().Name);
            await Task.Delay(TimeSpan.FromSeconds(2), ct);
            await channel.BasicRejectAsync(delivery.DeliveryTag, true, ct);
        }
    }

    private async Task ProcessAsync(EventEnvelope message, CancellationToken ct)
    {
        await using var scope = scopes.CreateAsyncScope();
        var db = scope.ServiceProvider.GetRequiredService<T>();
        await using var transaction = await db.Database.BeginTransactionAsync(ct);
        await db.LockOrderAsync(message.CorrelationId, ct);
        if (!await db.Inbox.AnyAsync(row => row.Consumer == broker.Queue && row.EventId == message.EventId, ct))
        {
            await scope.ServiceProvider.GetRequiredService<IEnvelopeHandler>().HandleAsync(message, ct);
            db.Inbox.Add(new InboxMessage { Consumer = broker.Queue, EventId = message.EventId, ProcessedAt = clock.GetUtcNow() });
            await db.SaveChangesAsync(ct);
        }
        await transaction.CommitAsync(ct);
    }

    private static string? Header(IDictionary<string, object?>? headers, string key) =>
        headers is not null && headers.TryGetValue(key, out var value) && value is byte[] bytes
            ? Encoding.UTF8.GetString(bytes) : null;
}
