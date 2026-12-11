using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace CommerceMesh.Inventory.Domain;

public sealed class ReservationLine
{
    public Guid ReservationId { get; set; }
    public Guid ProductId { get; set; }
    public int Quantity { get; set; }
}

internal sealed class ReservationLineConfiguration : IEntityTypeConfiguration<ReservationLine>
{
    public void Configure(EntityTypeBuilder<ReservationLine> builder)
    {
        builder.ToTable("ReservationLines", table =>
            table.HasCheckConstraint("CK_ReservationLine_Quantity", "\"Quantity\" > 0"));
        builder.HasKey(line => new { line.ReservationId, line.ProductId });
        builder.HasOne<Stock>().WithMany().HasForeignKey(line => line.ProductId).OnDelete(DeleteBehavior.Restrict);
    }
}
