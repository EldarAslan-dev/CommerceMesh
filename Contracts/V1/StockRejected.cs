namespace CommerceMesh.Contracts;

public sealed record StockRejected(Guid OrderId, string Reason);
