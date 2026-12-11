namespace CommerceMesh.Inventory.Application;

public interface IInventoryService
{
    Task<StockPage> ListAsync(int page, int pageSize, CancellationToken cancellationToken);
    Task<InventoryResult<StockResponse>> AdjustAsync(
        StockAdjustmentRequest request, Guid operatorId, CancellationToken cancellationToken);
    Task<InventoryResult<int>> SeedAsync(StockSeedRequest request, CancellationToken cancellationToken);
}
