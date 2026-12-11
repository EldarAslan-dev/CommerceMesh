using System.Text.Json;
using System.Text.Json.Serialization;

namespace CommerceMesh.Contracts;

public sealed record EventEnvelope(
    Guid EventId,
    string Type,
    int Version,
    DateTimeOffset OccurredAt,
    Guid CorrelationId,
    Guid? CausationId,
    JsonElement Payload)
{
    public const int CurrentVersion = 1;

    public static JsonSerializerOptions Json { get; } = new(JsonSerializerDefaults.Web)
    {
        Converters = { new JsonStringEnumConverter(namingPolicy: null, allowIntegerValues: false) }
    };

    public static EventEnvelope Create<T>(Guid orderId, T payload, Guid? causationId = null) =>
        new(Guid.NewGuid(), typeof(T).Name, CurrentVersion, DateTimeOffset.UtcNow, orderId, causationId,
            JsonSerializer.SerializeToElement(payload, Json));

    public T Read<T>() => Version == CurrentVersion && Type == typeof(T).Name
        ? Payload.Deserialize<T>(Json) ?? throw new JsonException("Missing event payload.")
        : throw new JsonException("Unsupported event type or version.");
}
