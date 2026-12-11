namespace CommerceMesh.Contracts;

public sealed record ReserveStock(Guid OrderId, IReadOnlyList<StockItem> Lines);
