using System.Text.Json;
using CommerceMesh.Contracts;
using Xunit;

namespace CommerceMesh.Tests.UnitTests;

public sealed class EventEnvelopeTests
{
    [Fact]
    public void VersionOnePreservesCausationCorrelationAndStringScenario()
    {
        var order = Guid.NewGuid();
        var causation = Guid.NewGuid();
        var envelope = EventEnvelope.Create(order, new ChargeSandbox(order, 199, PaymentScenario.Decline), causation);

        var json = JsonSerializer.Serialize(envelope, EventEnvelope.Json);
        var copy = JsonSerializer.Deserialize<EventEnvelope>(json, EventEnvelope.Json);

        Assert.NotNull(copy);
        Assert.Equal(1, copy.Version);
        Assert.Equal(order, copy.CorrelationId);
        Assert.Equal(causation, copy.CausationId);
        Assert.NotEqual(Guid.Empty, copy.EventId);
        Assert.Equal(TimeSpan.Zero, copy.OccurredAt.Offset);
        Assert.Equal("Decline", copy.Payload.GetProperty("scenario").GetString());
        Assert.Equal(new ChargeSandbox(order, 199, PaymentScenario.Decline), copy.Read<ChargeSandbox>());
        Assert.Throws<JsonException>(() => copy.Read<RefundSandbox>());
        Assert.Throws<JsonException>(() => (copy with { Version = 2 }).Read<ChargeSandbox>());
    }
}
