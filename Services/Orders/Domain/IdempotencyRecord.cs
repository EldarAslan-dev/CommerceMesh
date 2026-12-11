using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace CommerceMesh.Orders.Domain;

public sealed class IdempotencyRecord
{
    public Guid CustomerId { get; init; }
    public required string Key { get; init; }
    public required string RequestHash { get; init; }
    public Guid OrderId { get; init; }
}

internal sealed class IdempotencyRecordConfiguration : IEntityTypeConfiguration<IdempotencyRecord>
{
    public void Configure(EntityTypeBuilder<IdempotencyRecord> entity)
    {
        entity.ToTable("IdempotencyRecords");
        entity.HasKey(record => new { record.CustomerId, record.Key }).HasName("PK_IdempotencyRecords");
        entity.Property(record => record.Key).HasMaxLength(100);
        entity.Property(record => record.RequestHash).HasMaxLength(64);
        entity.HasOne<Order>().WithMany().HasForeignKey(record => record.OrderId).OnDelete(DeleteBehavior.Restrict);
    }
}
