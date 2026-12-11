using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace CommerceMesh.Orders.Domain;

public sealed class PendingSagaEvent
{
    public Guid EventId { get; init; }
    public Guid OrderId { get; init; }
    public DateTimeOffset OccurredAt { get; init; }
    public required string Envelope { get; init; }
}

internal sealed class PendingSagaEventConfiguration : IEntityTypeConfiguration<PendingSagaEvent>
{
    public void Configure(EntityTypeBuilder<PendingSagaEvent> entity)
    {
        entity.ToTable("PendingSagaEvents");
        entity.HasKey(entry => entry.EventId);
        entity.Property(entry => entry.Envelope).HasColumnType("jsonb");
        entity.HasIndex(entry => new { entry.OrderId, entry.OccurredAt, entry.EventId });
        entity.HasOne<Order>().WithMany().HasForeignKey(entry => entry.OrderId).OnDelete(DeleteBehavior.Restrict);
    }
}
