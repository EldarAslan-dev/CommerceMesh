namespace CommerceMesh.Inventory.Application;

public interface IProductExistence
{
    Task<ProductAvailability> CheckAsync(Guid productId, CancellationToken cancellationToken);
}
