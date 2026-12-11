using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace CommerceMesh.PaymentSandbox.Domain;

public sealed class Refund
{
    public Guid Id { get; set; } = Guid.NewGuid();
    public Guid PaymentId { get; set; }
    public long AmountMinor { get; set; }
    public DateTimeOffset CreatedAt { get; set; }
}

internal sealed class RefundConfiguration : IEntityTypeConfiguration<Refund>
{
    public void Configure(EntityTypeBuilder<Refund> builder)
    {
        builder.ToTable("Refunds", table =>
            table.HasCheckConstraint("CK_Refund_AmountMinor", "\"AmountMinor\" >= 0"));
        builder.HasIndex(refund => refund.PaymentId).IsUnique();
        builder.HasOne<PaymentAttempt>().WithOne().HasForeignKey<Refund>(refund => refund.PaymentId)
            .OnDelete(DeleteBehavior.Restrict);
    }
}
