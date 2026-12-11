namespace CommerceMesh.Catalog.Application.Common;

public sealed record Result<T>(T? Value, CatalogError Error = CatalogError.None) where T : class;
