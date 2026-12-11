using CommerceMesh.Infrastructure;
using Microsoft.EntityFrameworkCore.Design;

namespace CommerceMesh.Orders.Persistence;

public sealed class OrdersDbContextFactory : IDesignTimeDbContextFactory<OrdersDbContext>
{
    public OrdersDbContext CreateDbContext(string[] args) => new(DesignDatabase.Options<OrdersDbContext>());
}
