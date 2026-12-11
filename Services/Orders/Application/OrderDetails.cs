using CommerceMesh.Orders.Domain;

namespace CommerceMesh.Orders.Application;

public sealed record OrderDetails(Guid Id, OrderStatus Status, long TotalMinor, string Currency,
    DateTimeOffset CreatedAt, IReadOnlyList<OrderLineResponse> Lines);
