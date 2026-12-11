using CommerceMesh.Catalog.Application.Common;
using CommerceMesh.Catalog.Application.DTOs;

namespace CommerceMesh.Catalog.Application.Services;

public interface ICatalogService
{
    Task<PageResponse<ProductResponse>> ListPublicAsync(ProductQuery query, CancellationToken cancellationToken);
    Task<PageResponse<OperatorProductResponse>> ListOperatorAsync(ProductQuery query, CancellationToken cancellationToken);
    Task<Result<ProductResponse>> FindPublicAsync(Guid id, CancellationToken cancellationToken);
    Task<IReadOnlyList<ProductPriceResponse>> GetPricesAsync(PriceLookupRequest request, CancellationToken cancellationToken);
    Task<Result<OperatorProductResponse>> CreateAsync(CreateProductRequest request, CancellationToken cancellationToken);
    Task<Result<OperatorProductResponse>> UpdateAsync(Guid id, UpdateProductRequest request, CancellationToken cancellationToken);
}
