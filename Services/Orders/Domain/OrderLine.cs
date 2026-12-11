using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace CommerceMesh.Orders.Domain;

public sealed class OrderLine
{
    public Guid Id { get; init; } = Guid.NewGuid();
    public Guid OrderId { get; init; }
    public Guid ProductId { get; init; }
    public required string NameSnapshot { get; init; }
    public long UnitPriceMinor { get; init; }
    public int Qty { get; init; }
    public long LineTotalMinor { get; init; }
    public DateTimeOffset CreatedAt { get; init; }
}

internal sealed class OrderLineConfiguration : IEntityTypeConfiguration<OrderLine>
{
    public void Configure(EntityTypeBuilder<OrderLine> entity)
    {
        entity.ToTable("OrderLines", table => table.HasCheckConstraint("CK_OrderLines_Amount",
            "\"Qty\" BETWEEN 1 AND 99 AND \"UnitPriceMinor\" >= 0 AND \"LineTotalMinor\" = \"UnitPriceMinor\" * \"Qty\""));
        entity.Property(line => line.NameSnapshot).HasMaxLength(200);
        entity.HasIndex(line => new { line.OrderId, line.ProductId }).IsUnique();
    }
}
