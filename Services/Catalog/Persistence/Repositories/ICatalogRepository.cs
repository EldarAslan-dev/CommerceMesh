using CommerceMesh.Catalog.Application.Common;
using CommerceMesh.Catalog.Application.DTOs;
using CommerceMesh.Catalog.Domain.Entities;

namespace CommerceMesh.Catalog.Persistence.Repositories;

public interface ICatalogRepository
{
    Task<PageResponse<ProductResponse>> ListPublicAsync(string? search, int page, int pageSize,
        CancellationToken cancellationToken);

    Task<PageResponse<OperatorProductResponse>> ListOperatorAsync(string? search, int page, int pageSize,
        CancellationToken cancellationToken);

    Task<ProductResponse?> FindPublicAsync(Guid id, CancellationToken cancellationToken);
    Task<IReadOnlyList<ProductPriceResponse>> GetPricesAsync(Guid[] productIds, CancellationToken cancellationToken);
    Task<Product?> FindForUpdateAsync(Guid id, CancellationToken cancellationToken);
    void Add(Product product);
    Task<CatalogError> SaveChangesAsync(CancellationToken cancellationToken);
}
