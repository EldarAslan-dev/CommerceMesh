using System.Linq.Expressions;
using CommerceMesh.Infrastructure;
using CommerceMesh.Orders.Application;
using CommerceMesh.Orders.Domain;
using Microsoft.EntityFrameworkCore;

namespace CommerceMesh.Orders.Persistence;

internal sealed class OrderQueries(OrdersDbContext db) : IOrderQueries
{
    private static readonly Expression<Func<SagaState, SagaSummary>> SagaProjection =
        row => new SagaSummary(row.OrderId, row.Step, row.Order.Status, row.DeadlineAt, row.ReservationId,
            row.PaymentId, row.LastEventId, row.FailureCode, row.Version, row.AwaitingRelease, row.AwaitingRefund);
    private static readonly Expression<Func<SagaEvent, TimelineEntry>> EventProjection =
        row => new TimelineEntry(row.OrderId, row.Sequence, row.Type, row.CreatedAt, row.CorrelationId, row.EventId, row.Reason);

    public Task<PageResponse<OrderSummary>> ListAsync(Guid customerId, OrderStatus? status, int page, int size, CancellationToken ct)
    {
        var query = db.Orders.AsNoTracking().Where(row => row.CustomerId == customerId);
        if (status is { } filter)
            query = query.Where(row => row.Status == filter);
        return PageAsync(query.OrderByDescending(row => row.CreatedAt).ThenBy(row => row.Id)
            .Select(row => new OrderSummary(row.Id, row.Status, row.TotalMinor, row.Currency, row.CreatedAt)), page, size, ct);
    }

    public Task<OrderDetails?> FindAsync(Guid customerId, Guid id, CancellationToken ct) =>
        db.Orders.AsNoTracking().Where(row => row.Id == id && row.CustomerId == customerId)
            .Select(row => new OrderDetails(row.Id, row.Status, row.TotalMinor, row.Currency, row.CreatedAt,
                row.Lines.OrderBy(line => line.ProductId).Select(line =>
                    new OrderLineResponse(line.ProductId, line.NameSnapshot, line.UnitPriceMinor, line.Qty, line.LineTotalMinor)).ToList()))
            .SingleOrDefaultAsync(ct);

    public async Task<PageResponse<TimelineEntry>?> TimelineAsync(Guid customerId, Guid id, int page, int size, CancellationToken ct)
    {
        if (!await db.Orders.AnyAsync(row => row.Id == id && row.CustomerId == customerId, ct))
            return null;
        return await PageAsync(db.SagaEvents.AsNoTracking().Where(row => row.OrderId == id).OrderBy(row => row.Sequence)
            .Select(EventProjection).Select(row => new TimelineEntry(row.OrderId, row.Sequence, row.Type, row.CreatedAt,
                row.CorrelationId, row.EventId, null)), page, size, ct);
    }

    public Task<PageResponse<SagaSummary>> SagasAsync(SagaStep? state, int page, int size, CancellationToken ct)
    {
        var query = db.Sagas.AsNoTracking();
        if (state is { } filter)
            query = query.Where(row => row.Step == filter);
        return PageAsync(query.OrderByDescending(row => row.Order.CreatedAt).ThenBy(row => row.OrderId)
            .Select(SagaProjection), page, size, ct);
    }

    public Task<SagaSummary?> SagaAsync(Guid id, CancellationToken ct) =>
        db.Sagas.AsNoTracking().Where(row => row.OrderId == id).Select(SagaProjection).SingleOrDefaultAsync(ct);

    public Task<PageResponse<TimelineEntry>> EventsAsync(Guid? id, int page, int size, CancellationToken ct)
    {
        var query = db.SagaEvents.AsNoTracking();
        if (id is { } orderId)
            query = query.Where(row => row.OrderId == orderId);
        return PageAsync(query.OrderByDescending(row => row.CreatedAt).ThenBy(row => row.OrderId)
            .ThenByDescending(row => row.Sequence).Select(EventProjection), page, size, ct);
    }

    private static async Task<PageResponse<T>> PageAsync<T>(IQueryable<T> query, int page, int size, CancellationToken ct)
    {
        var count = await query.CountAsync(ct);
        var items = await query.Skip((page - 1) * size).Take(size).ToListAsync(ct);
        return new PageResponse<T>(items, page, size, count);
    }
}
