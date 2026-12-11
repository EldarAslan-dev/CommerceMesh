namespace CommerceMesh.Orders.Application;

internal sealed record CatalogPrice(Guid ProductId, string Name, long PriceMinor, string Currency);
