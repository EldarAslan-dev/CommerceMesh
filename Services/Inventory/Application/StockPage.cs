namespace CommerceMesh.Inventory.Application;

public sealed record StockPage(IReadOnlyList<StockResponse> Items, int Page, int PageSize, int TotalCount);
