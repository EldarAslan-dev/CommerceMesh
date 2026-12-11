using System.Text.Json;
using CommerceMesh.Contracts;
using Microsoft.EntityFrameworkCore;
using RabbitMQ.Client;

namespace CommerceMesh.Infrastructure;

internal static class DeadLetterReplay
{
    private const int MaxScannedDeliveries = 100;

    public static async Task<bool> RunAsync(MessagingDbContext db, BrokerTopology broker, Guid eventId, CancellationToken ct)
    {
        using var timeout = CancellationTokenSource.CreateLinkedTokenSource(ct);
        timeout.CancelAfter(TimeSpan.FromSeconds(30));
        ct = timeout.Token;
        if (await db.Inbox.AnyAsync(row => row.Consumer == broker.Queue && row.EventId == eventId, ct))
            return false;

        await using var connection = await broker.ConnectAsync(ct);
        await using var channel = await connection.CreateChannelAsync(new CreateChannelOptions(true, true), ct);
        for (var index = 0; index < MaxScannedDeliveries; index++)
        {
            var delivery = await channel.BasicGetAsync(broker.Queue + ".dead", false, ct);
            if (delivery is null)
                return false;
            // Kanal bağlandıqda təsdiqlənməmiş digər mesajlar növbəyə qayıdır.
            if (delivery.BasicProperties.MessageId != eventId.ToString())
                continue;

            var envelope = JsonSerializer.Deserialize<EventEnvelope>(delivery.Body.Span, EventEnvelope.Json);
            if (envelope is null || envelope.EventId != eventId || envelope.Version != EventEnvelope.CurrentVersion ||
                delivery.BasicProperties.Type != envelope.Type || envelope.CorrelationId == Guid.Empty)
                throw new InvalidOperationException("A malformed dead-letter envelope cannot be replayed unchanged.");

            var headers = new Dictionary<string, object?>();
            var originalHeaders = delivery.BasicProperties.Headers;
            if (originalHeaders is not null)
            {
                foreach (var traceHeader in new[] { "traceparent", "tracestate" })
                    if (originalHeaders.TryGetValue(traceHeader, out var value))
                        headers[traceHeader] = value;
            }
            var properties = new BasicProperties
            {
                MessageId = eventId.ToString(), CorrelationId = envelope.CorrelationId.ToString(),
                Type = envelope.Type, ContentType = "application/json", Persistent = true, Headers = headers
            };
            await channel.BasicPublishAsync(BrokerTopology.Exchange, envelope.Type, true, properties, delivery.Body, ct);
            await channel.BasicAckAsync(delivery.DeliveryTag, false, ct);
            return true;
        }
        return false;
    }
}
