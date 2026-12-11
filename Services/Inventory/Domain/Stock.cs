using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace CommerceMesh.Inventory.Domain;

public sealed class Stock
{
    public Guid ProductId { get; set; }
    public long AvailableQty { get; set; }
    public long ReservedQty { get; set; }
    public long Version { get; set; } = 1;
    public DateTimeOffset CreatedAt { get; set; }
    public DateTimeOffset? UpdatedAt { get; set; }

    public void Reserve(int quantity, DateTimeOffset now)
    {
        AvailableQty -= quantity;
        ReservedQty += quantity;
        MarkChanged(now);
    }

    public void Commit(int quantity, DateTimeOffset now)
    {
        ReservedQty -= quantity;
        MarkChanged(now);
    }

    public void Release(int quantity, bool wasCommitted, DateTimeOffset now)
    {
        AvailableQty = checked(AvailableQty + quantity);
        if (!wasCommitted)
        {
            ReservedQty -= quantity;
        }

        MarkChanged(now);
    }

    public void Adjust(int delta, DateTimeOffset now)
    {
        AvailableQty = checked(AvailableQty + delta);
        MarkChanged(now);
    }

    private void MarkChanged(DateTimeOffset now)
    {
        Version++;
        UpdatedAt = now;
    }
}

internal sealed class StockConfiguration : IEntityTypeConfiguration<Stock>
{
    public void Configure(EntityTypeBuilder<Stock> builder)
    {
        builder.ToTable("Stock", table =>
        {
            table.HasCheckConstraint("CK_Stock_AvailableQty", "\"AvailableQty\" >= 0");
            table.HasCheckConstraint("CK_Stock_ReservedQty", "\"ReservedQty\" >= 0");
            table.HasCheckConstraint("CK_Stock_Version", "\"Version\" > 0");
        });
        builder.HasKey(stock => stock.ProductId);
        builder.Property(stock => stock.ProductId).ValueGeneratedNever();
        builder.Property(stock => stock.Version).IsConcurrencyToken();
    }
}
