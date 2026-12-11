using CommerceMesh.Orders.Domain;

namespace CommerceMesh.Orders.Application;

public sealed record OrderSummary(Guid Id, OrderStatus Status, long TotalMinor, string Currency, DateTimeOffset CreatedAt);
