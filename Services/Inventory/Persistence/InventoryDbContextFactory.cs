using CommerceMesh.Infrastructure;
using Microsoft.EntityFrameworkCore.Design;

namespace CommerceMesh.Inventory.Persistence;

public sealed class InventoryDbContextFactory : IDesignTimeDbContextFactory<InventoryDbContext>
{
    public InventoryDbContext CreateDbContext(string[] args) => new(DesignDatabase.Options<InventoryDbContext>());
}
