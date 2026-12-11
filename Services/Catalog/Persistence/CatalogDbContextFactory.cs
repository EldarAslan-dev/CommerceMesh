using CommerceMesh.Infrastructure;
using Microsoft.EntityFrameworkCore.Design;

namespace CommerceMesh.Catalog.Persistence;

public sealed class CatalogDbContextFactory : IDesignTimeDbContextFactory<CatalogDbContext>
{
    public CatalogDbContext CreateDbContext(string[] args) => new(DesignDatabase.Options<CatalogDbContext>());
}
