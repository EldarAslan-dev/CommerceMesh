using CommerceMesh.Orders.Domain;

namespace CommerceMesh.Orders.Application;

public sealed record CheckoutResponse(Guid Id, OrderStatus Status, long TotalMinor);
