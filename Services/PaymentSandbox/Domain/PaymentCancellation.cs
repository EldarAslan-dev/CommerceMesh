using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace CommerceMesh.PaymentSandbox.Domain;

public sealed class PaymentCancellation
{
    public Guid OrderId { get; set; }
    public DateTimeOffset CreatedAt { get; set; }
}

internal sealed class PaymentCancellationConfiguration : IEntityTypeConfiguration<PaymentCancellation>
{
    public void Configure(EntityTypeBuilder<PaymentCancellation> builder)
    {
        builder.ToTable("PaymentCancellations");
        builder.HasKey(cancellation => cancellation.OrderId);
        builder.Property(cancellation => cancellation.OrderId).ValueGeneratedNever();
    }
}
