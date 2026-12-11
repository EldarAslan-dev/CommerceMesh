using CommerceMesh.Infrastructure;

namespace CommerceMesh.Orders.Application;

public interface ISagaOperator
{
    Task<Result<long>> RetryAsync(Guid id, long expectedVersion, string? reason, CancellationToken ct);
}
