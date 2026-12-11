namespace CommerceMesh.Orders.Application;

public sealed record OrderLineResponse(Guid ProductId, string NameSnapshot, long UnitPriceMinor, int Quantity, long LineTotalMinor);
