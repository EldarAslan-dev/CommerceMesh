using CommerceMesh.Contracts;

namespace CommerceMesh.Orders.Application;

internal interface ICatalogPricing
{
    Task<IReadOnlyList<CatalogPrice>?> GetPricesAsync(IReadOnlyList<StockItem> lines, CancellationToken ct);
}
