using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace CommerceMesh.Orders.Domain;

public sealed class SagaState
{
    public Guid OrderId { get; init; }
    public Order Order { get; init; } = null!;
    public SagaStep Step { get; set; }
    public DateTimeOffset DeadlineAt { get; set; }
    public Guid? ReservationId { get; set; }
    public Guid? PaymentId { get; set; }
    public Guid? LastEventId { get; set; }
    public string? FailureCode { get; set; }
    public bool AwaitingRelease { get; set; }
    public bool AwaitingRefund { get; set; }
    public int Retries { get; set; }
    public int Sequence { get; set; }
    public long Version { get; set; } = 1;
}

internal sealed class SagaStateConfiguration : IEntityTypeConfiguration<SagaState>
{
    public void Configure(EntityTypeBuilder<SagaState> entity)
    {
        entity.ToTable("Sagas", table =>
        {
            table.HasCheckConstraint("CK_Sagas_Step", "\"Step\" IN ('AwaitingStock','AwaitingPayment','AwaitingCommit','Compensating','Confirmed','Failed')");
            table.HasCheckConstraint("CK_Sagas_Compensation", "(\"Step\" = 'Compensating') = (\"AwaitingRelease\" OR \"AwaitingRefund\")");
        });
        entity.HasKey(saga => saga.OrderId);
        entity.HasOne(saga => saga.Order).WithOne().HasForeignKey<SagaState>(saga => saga.OrderId).OnDelete(DeleteBehavior.Restrict);
        entity.Property(saga => saga.Step).HasConversion<string>().HasMaxLength(25);
        entity.Property(saga => saga.Version).IsConcurrencyToken();
        entity.Property(saga => saga.FailureCode).HasMaxLength(100);
        entity.HasIndex(saga => new { saga.Step, saga.DeadlineAt });
    }
}
