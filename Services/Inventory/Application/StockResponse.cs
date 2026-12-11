namespace CommerceMesh.Inventory.Application;

public sealed record StockResponse(Guid ProductId, long AvailableQty, long ReservedQty, long Version);
