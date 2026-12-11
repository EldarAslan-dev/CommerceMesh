namespace CommerceMesh.Catalog.Application.DTOs;

public sealed record ProductResponse(Guid Id, string Sku, string Name, string Description, long PriceMinor,
    string Currency);
