namespace CommerceMesh.Catalog.Application.DTOs;

public sealed record ProductPriceResponse(Guid ProductId, string Name, long PriceMinor, string Currency);
