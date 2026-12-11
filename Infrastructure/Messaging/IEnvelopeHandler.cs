using CommerceMesh.Contracts;

namespace CommerceMesh.Infrastructure;

public interface IEnvelopeHandler
{
    Task HandleAsync(EventEnvelope message, CancellationToken ct);
}
