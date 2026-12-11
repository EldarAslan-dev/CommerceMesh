using CommerceMesh.Infrastructure;
using CommerceMesh.Orders.Domain;

namespace CommerceMesh.Orders.Application;

public interface IOrderQueries
{
    Task<PageResponse<OrderSummary>> ListAsync(Guid customerId, OrderStatus? status, int page, int size, CancellationToken ct);
    Task<OrderDetails?> FindAsync(Guid customerId, Guid id, CancellationToken ct);
    Task<PageResponse<TimelineEntry>?> TimelineAsync(Guid customerId, Guid id, int page, int size, CancellationToken ct);
    Task<PageResponse<SagaSummary>> SagasAsync(SagaStep? state, int page, int size, CancellationToken ct);
    Task<SagaSummary?> SagaAsync(Guid id, CancellationToken ct);
    Task<PageResponse<TimelineEntry>> EventsAsync(Guid? id, int page, int size, CancellationToken ct);
}
