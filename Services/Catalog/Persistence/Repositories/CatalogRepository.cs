using System.Linq.Expressions;
using CommerceMesh.Catalog.Application.Common;
using CommerceMesh.Catalog.Application.DTOs;
using CommerceMesh.Catalog.Domain.Entities;
using Microsoft.EntityFrameworkCore;
using Npgsql;

namespace CommerceMesh.Catalog.Persistence.Repositories;

public sealed class CatalogRepository(CatalogDbContext db) : ICatalogRepository
{
    private static readonly Expression<Func<Product, ProductResponse>> PublicProjection = product =>
        new ProductResponse(product.Id, product.Sku, product.Name, product.Description, product.PriceMinor,
            product.Currency);

    private static readonly Expression<Func<Product, OperatorProductResponse>> OperatorProjection = product =>
        new OperatorProductResponse(product.Id, product.Sku, product.Name, product.Description, product.PriceMinor,
            product.Currency, product.IsActive, product.Version, product.CreatedAt, product.UpdatedAt);

    public Task<PageResponse<ProductResponse>> ListPublicAsync(string? search, int page, int pageSize,
        CancellationToken cancellationToken) =>
        ListAsync(db.Products.Where(product => product.IsActive), PublicProjection, search, page, pageSize,
            cancellationToken);

    public Task<PageResponse<OperatorProductResponse>> ListOperatorAsync(string? search, int page, int pageSize,
        CancellationToken cancellationToken) =>
        ListAsync(db.Products, OperatorProjection, search, page, pageSize, cancellationToken);

    public Task<ProductResponse?> FindPublicAsync(Guid id, CancellationToken cancellationToken) =>
        db.Products.AsNoTracking()
            .Where(product => product.Id == id && product.IsActive)
            .Select(PublicProjection)
            .SingleOrDefaultAsync(cancellationToken);

    public async Task<IReadOnlyList<ProductPriceResponse>> GetPricesAsync(Guid[] productIds,
        CancellationToken cancellationToken) =>
        await db.Products.AsNoTracking()
            .Where(product => product.IsActive && productIds.Contains(product.Id))
            .OrderBy(product => product.Id)
            .Select(product => new ProductPriceResponse(product.Id, product.Name, product.PriceMinor, product.Currency))
            .ToListAsync(cancellationToken);

    public Task<Product?> FindForUpdateAsync(Guid id, CancellationToken cancellationToken) =>
        db.Products.SingleOrDefaultAsync(product => product.Id == id, cancellationToken);

    public void Add(Product product) => db.Products.Add(product);

    public async Task<CatalogError> SaveChangesAsync(CancellationToken cancellationToken)
    {
        try
        {
            await db.SaveChangesAsync(cancellationToken);
            return CatalogError.None;
        }
        catch (DbUpdateConcurrencyException)
        {
            return CatalogError.StaleVersion;
        }
        catch (DbUpdateException exception) when (exception.InnerException is PostgresException
            { SqlState: PostgresErrorCodes.UniqueViolation, ConstraintName: ProductConfiguration.SkuConstraint })
        {
            return CatalogError.DuplicateSku;
        }
    }

    private static async Task<PageResponse<T>> ListAsync<T>(IQueryable<Product> source,
        Expression<Func<Product, T>> projection, string? search, int page, int pageSize,
        CancellationToken cancellationToken)
    {
        var query = source.AsNoTracking();
        if (!string.IsNullOrWhiteSpace(search))
        {
            var escapedSearch = search.Trim().Replace("\\", "\\\\").Replace("%", "\\%").Replace("_", "\\_");
            var pattern = $"%{escapedSearch}%";
            query = query.Where(product => EF.Functions.ILike(product.Name, pattern, "\\")
                || EF.Functions.ILike(product.Sku, pattern, "\\"));
        }

        var count = await query.LongCountAsync(cancellationToken);
        var offset = (long)(page - 1) * pageSize;
        if (offset >= count || offset > int.MaxValue)
        {
            return new PageResponse<T>([], page, pageSize, count);
        }

        var items = await query
            .OrderByDescending(product => product.CreatedAt)
            .ThenBy(product => product.Id)
            .Skip((int)offset)
            .Take(pageSize)
            .Select(projection)
            .ToListAsync(cancellationToken);
        return new PageResponse<T>(items, page, pageSize, count);
    }
}
