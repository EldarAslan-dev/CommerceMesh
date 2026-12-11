using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace CommerceMesh.Inventory.Domain;

public sealed class StockAdjustment
{
    public Guid Id { get; set; } = Guid.NewGuid();
    public Guid ProductId { get; set; }
    public Guid OperatorId { get; set; }
    public int Delta { get; set; }
    public string Reason { get; set; } = "";
    public long StockVersion { get; set; }
    public DateTimeOffset CreatedAt { get; set; }
}

internal sealed class StockAdjustmentConfiguration : IEntityTypeConfiguration<StockAdjustment>
{
    public void Configure(EntityTypeBuilder<StockAdjustment> builder)
    {
        builder.ToTable("StockAdjustments", table =>
            table.HasCheckConstraint("CK_StockAdjustment_Delta", "\"Delta\" <> 0"));
        builder.Property(adjustment => adjustment.Reason).HasMaxLength(500);
        builder.HasIndex(adjustment => new { adjustment.ProductId, adjustment.StockVersion }).IsUnique();
        builder.HasOne<Stock>().WithMany().HasForeignKey(adjustment => adjustment.ProductId)
            .OnDelete(DeleteBehavior.Restrict);
    }
}
