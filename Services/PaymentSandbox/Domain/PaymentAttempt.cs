using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace CommerceMesh.PaymentSandbox.Domain;

public sealed class PaymentAttempt
{
    public Guid Id { get; set; } = Guid.NewGuid();
    public Guid OrderId { get; set; }
    public long AmountMinor { get; set; }
    public PaymentState State { get; set; }
    public DateTimeOffset CreatedAt { get; set; }
    public DateTimeOffset? UpdatedAt { get; set; }
    public long Version { get; set; } = 1;

    public void MarkRefunded(DateTimeOffset now)
    {
        State = PaymentState.Refunded;
        UpdatedAt = now;
        Version++;
    }
}

internal sealed class PaymentAttemptConfiguration : IEntityTypeConfiguration<PaymentAttempt>
{
    public void Configure(EntityTypeBuilder<PaymentAttempt> builder)
    {
        builder.ToTable("PaymentAttempts", table =>
        {
            table.HasCheckConstraint("CK_PaymentAttempt_State", "\"State\" IN ('Paid','Failed','Refunded')");
            table.HasCheckConstraint("CK_PaymentAttempt_AmountMinor", "\"AmountMinor\" >= 0");
            table.HasCheckConstraint("CK_PaymentAttempt_Version", "\"Version\" > 0");
        });
        builder.HasIndex(attempt => attempt.OrderId).IsUnique();
        builder.Property(attempt => attempt.State).HasConversion<string>().HasMaxLength(20);
        builder.Property(attempt => attempt.Version).IsConcurrencyToken();
    }
}
