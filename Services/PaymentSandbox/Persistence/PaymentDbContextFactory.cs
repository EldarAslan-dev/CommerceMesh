using CommerceMesh.Infrastructure;
using Microsoft.EntityFrameworkCore.Design;

namespace CommerceMesh.PaymentSandbox.Persistence;

public sealed class PaymentDbContextFactory : IDesignTimeDbContextFactory<PaymentDbContext>
{
    public PaymentDbContext CreateDbContext(string[] args) => new(DesignDatabase.Options<PaymentDbContext>());
}
