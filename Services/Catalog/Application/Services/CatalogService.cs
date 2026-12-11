using CommerceMesh.Catalog.Application.Common;
using CommerceMesh.Catalog.Application.DTOs;
using CommerceMesh.Catalog.Domain.Entities;
using CommerceMesh.Catalog.Persistence.Repositories;

namespace CommerceMesh.Catalog.Application.Services;

public sealed class CatalogService(ICatalogRepository repository, TimeProvider clock) : ICatalogService
{
    public Task<PageResponse<ProductResponse>> ListPublicAsync(ProductQuery query, CancellationToken cancellationToken) =>
        repository.ListPublicAsync(query.Search, query.Page, query.PageSize, cancellationToken);

    public Task<PageResponse<OperatorProductResponse>> ListOperatorAsync(ProductQuery query,
        CancellationToken cancellationToken) =>
        repository.ListOperatorAsync(query.Search, query.Page, query.PageSize, cancellationToken);

    public async Task<Result<ProductResponse>> FindPublicAsync(Guid id, CancellationToken cancellationToken)
    {
        var product = await repository.FindPublicAsync(id, cancellationToken);
        return product is null ? new(null, CatalogError.NotFound) : new(product);
    }

    public Task<IReadOnlyList<ProductPriceResponse>> GetPricesAsync(PriceLookupRequest request,
        CancellationToken cancellationToken) =>
        repository.GetPricesAsync(request.ProductIds, cancellationToken);

    public async Task<Result<OperatorProductResponse>> CreateAsync(CreateProductRequest request,
        CancellationToken cancellationToken)
    {
        if (request.PriceMinor is not long price || !IsValid(request.Sku, request.Name, request.Description, price))
        {
            return new(null, CatalogError.InvalidProduct);
        }

        var product = new Product(Guid.NewGuid(), NormalizeSku(request.Sku), request.Name.Trim(),
            request.Description.Trim(), price, request.IsActive, clock.GetUtcNow());
        repository.Add(product);
        return await SaveAsync(product, cancellationToken);
    }

    public async Task<Result<OperatorProductResponse>> UpdateAsync(Guid id, UpdateProductRequest request,
        CancellationToken cancellationToken)
    {
        if (request.PriceMinor is not long price || request.IsActive is not bool isActive ||
            request.Version is not long version || version < 1 ||
            !IsValid(request.Sku, request.Name, request.Description, price))
        {
            return new(null, CatalogError.InvalidProduct);
        }

        var product = await repository.FindForUpdateAsync(id, cancellationToken);
        if (product is null)
        {
            return new(null, CatalogError.NotFound);
        }

        if (product.Version != version || product.Version == long.MaxValue)
        {
            return new(null, CatalogError.StaleVersion);
        }

        product.Update(NormalizeSku(request.Sku), request.Name.Trim(), request.Description.Trim(), price,
            isActive, clock.GetUtcNow());
        return await SaveAsync(product, cancellationToken);
    }

    private async Task<Result<OperatorProductResponse>> SaveAsync(Product product,
        CancellationToken cancellationToken)
    {
        var error = await repository.SaveChangesAsync(cancellationToken);
        if (error != CatalogError.None)
        {
            return new(null, error);
        }

        return new(new OperatorProductResponse(product.Id, product.Sku, product.Name, product.Description,
            product.PriceMinor, product.Currency, product.IsActive, product.Version, product.CreatedAt,
            product.UpdatedAt));
    }

    private static bool IsValid(string sku, string name, string description, long priceMinor) =>
        !string.IsNullOrWhiteSpace(sku) && NormalizeSku(sku).Length <= Product.SkuLength &&
        !sku.Any(char.IsControl) &&
        !string.IsNullOrWhiteSpace(name) && name.Trim().Length <= Product.NameLength &&
        !name.Any(char.IsControl) &&
        !string.IsNullOrWhiteSpace(description) && description.Trim().Length <= Product.DescriptionLength &&
        !description.Contains('\0') && priceMinor >= 0;

    private static string NormalizeSku(string sku) => sku.Trim().ToUpperInvariant();
}
