using CommerceMesh.Contracts;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace CommerceMesh.Orders.Domain;

public sealed class Order
{
    public Guid Id { get; init; } = Guid.NewGuid();
    public Guid CustomerId { get; init; }
    public OrderStatus Status { get; set; }
    public long TotalMinor { get; init; }
    public string Currency { get; init; } = "AZN";
    public PaymentScenario Scenario { get; init; }
    public DateTimeOffset CreatedAt { get; init; }
    public DateTimeOffset? UpdatedAt { get; set; }
    public long Version { get; set; } = 1;
    public List<OrderLine> Lines { get; init; } = [];
}

internal sealed class OrderConfiguration : IEntityTypeConfiguration<Order>
{
    public void Configure(EntityTypeBuilder<Order> entity)
    {
        entity.ToTable("Orders", table =>
        {
            table.HasCheckConstraint("CK_Orders_Money", "\"TotalMinor\" >= 0 AND \"Currency\" = 'AZN'");
            table.HasCheckConstraint("CK_Orders_Status", "\"Status\" IN ('Pending','StockReserved','Paid','Confirmed','Compensating','Failed')");
            table.HasCheckConstraint("CK_Orders_Scenario", "\"Scenario\" IN ('Success','Decline')");
        });
        entity.Property(order => order.Status).HasConversion<string>().HasMaxLength(25);
        entity.Property(order => order.Scenario).HasConversion<string>().HasMaxLength(20);
        entity.Property(order => order.Currency).HasMaxLength(3);
        entity.Property(order => order.Version).IsConcurrencyToken();
        entity.HasOne<Account>().WithMany().HasForeignKey(order => order.CustomerId).OnDelete(DeleteBehavior.Restrict);
        entity.HasMany(order => order.Lines).WithOne().HasForeignKey(line => line.OrderId).OnDelete(DeleteBehavior.Restrict);
        entity.HasIndex(order => new { order.CustomerId, order.CreatedAt, order.Id });
        entity.HasIndex(order => new { order.CustomerId, order.Status, order.CreatedAt, order.Id });
    }
}
