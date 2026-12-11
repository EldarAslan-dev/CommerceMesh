using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace CommerceMesh.Orders.Domain;

public sealed class SagaEvent
{
    public Guid OrderId { get; init; }
    public int Sequence { get; init; }
    public required string Type { get; init; }
    public DateTimeOffset CreatedAt { get; init; }
    public Guid CorrelationId { get; init; }
    public Guid? EventId { get; init; }
    public string? Reason { get; init; }
}

internal sealed class SagaEventConfiguration : IEntityTypeConfiguration<SagaEvent>
{
    public void Configure(EntityTypeBuilder<SagaEvent> entity)
    {
        entity.ToTable("SagaEvents");
        entity.HasKey(entry => new { entry.OrderId, entry.Sequence });
        entity.HasOne<Order>().WithMany().HasForeignKey(entry => entry.OrderId).OnDelete(DeleteBehavior.Restrict);
        entity.Property(entry => entry.Type).HasMaxLength(80);
        entity.Property(entry => entry.Reason).HasMaxLength(500);
        entity.HasIndex(entry => new { entry.CreatedAt, entry.OrderId, entry.Sequence });
    }
}
