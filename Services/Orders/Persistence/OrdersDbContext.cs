using CommerceMesh.Infrastructure;
using CommerceMesh.Orders.Domain;
using Microsoft.EntityFrameworkCore;

namespace CommerceMesh.Orders.Persistence;

public sealed class OrdersDbContext(DbContextOptions<OrdersDbContext> options) : MessagingDbContext(options)
{
    public DbSet<Account> Accounts => Set<Account>();
    public DbSet<Order> Orders => Set<Order>();
    public DbSet<SagaState> Sagas => Set<SagaState>();
    public DbSet<SagaEvent> SagaEvents => Set<SagaEvent>();
    public DbSet<PendingSagaEvent> PendingSagaEvents => Set<PendingSagaEvent>();
    public DbSet<IdempotencyRecord> Idempotency => Set<IdempotencyRecord>();

    protected override void OnModelCreating(ModelBuilder modelBuilder)
    {
        base.OnModelCreating(modelBuilder);
        modelBuilder.ApplyConfigurationsFromAssembly(typeof(OrdersDbContext).Assembly);
    }
}
