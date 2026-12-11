namespace CommerceMesh.Catalog.Application.DTOs;

public sealed record OperatorProductResponse(Guid Id, string Sku, string Name, string Description, long PriceMinor,
    string Currency, bool IsActive, long Version, DateTimeOffset CreatedAt, DateTimeOffset? UpdatedAt);
