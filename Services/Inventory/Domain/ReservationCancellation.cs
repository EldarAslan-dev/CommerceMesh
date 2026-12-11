using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace CommerceMesh.Inventory.Domain;

public sealed class ReservationCancellation
{
    public Guid OrderId { get; set; }
    public DateTimeOffset CreatedAt { get; set; }
}

internal sealed class ReservationCancellationConfiguration : IEntityTypeConfiguration<ReservationCancellation>
{
    public void Configure(EntityTypeBuilder<ReservationCancellation> builder)
    {
        builder.ToTable("ReservationCancellations");
        builder.HasKey(cancellation => cancellation.OrderId);
        builder.Property(cancellation => cancellation.OrderId).ValueGeneratedNever();
    }
}
