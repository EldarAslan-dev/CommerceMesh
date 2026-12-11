namespace CommerceMesh.Orders.Application;

public sealed record CheckoutLine(Guid ProductId, int Quantity);
