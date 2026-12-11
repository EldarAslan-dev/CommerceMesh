using CommerceMesh.Infrastructure;
using CommerceMesh.PaymentSandbox.Domain;
using Microsoft.EntityFrameworkCore;

namespace CommerceMesh.PaymentSandbox.Persistence;

public sealed class PaymentDbContext(DbContextOptions<PaymentDbContext> options) : MessagingDbContext(options)
{
    public DbSet<PaymentAttempt> Attempts => Set<PaymentAttempt>();
    public DbSet<Refund> Refunds => Set<Refund>();
    public DbSet<PaymentCancellation> PaymentCancellations => Set<PaymentCancellation>();

    protected override void OnModelCreating(ModelBuilder modelBuilder)
    {
        base.OnModelCreating(modelBuilder);
        modelBuilder.ApplyConfigurationsFromAssembly(typeof(PaymentDbContext).Assembly);
    }
}
