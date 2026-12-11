using System.Diagnostics;
using System.Text.Json;
using CommerceMesh.Contracts;
using Microsoft.EntityFrameworkCore;

namespace CommerceMesh.Infrastructure;

public abstract class MessagingDbContext(DbContextOptions options) : DbContext(options)
{
    public DbSet<OutboxMessage> Outbox => Set<OutboxMessage>();
    public DbSet<InboxMessage> Inbox => Set<InboxMessage>();

    protected override void OnModelCreating(ModelBuilder modelBuilder)
    {
        modelBuilder.Entity<OutboxMessage>(entity =>
        {
            entity.ToTable("OutboxMessages");
            entity.HasKey(row => row.EventId);
            entity.Property(row => row.Payload).HasColumnType("jsonb");
            entity.Property(row => row.Type).HasMaxLength(80);
            entity.Property(row => row.TraceParent).HasMaxLength(128);
            entity.Property(row => row.TraceState).HasMaxLength(512);
            entity.HasIndex(row => new { row.State, row.NextAttemptAt, row.LeaseUntil });
            entity.HasIndex(row => new { row.CorrelationId, row.OccurredAt });
        });
        modelBuilder.Entity<InboxMessage>(entity =>
        {
            entity.ToTable("InboxMessages");
            entity.HasKey(row => new { row.Consumer, row.EventId });
            entity.Property(row => row.Consumer).HasMaxLength(80);
        });
    }

    public void Enqueue(EventEnvelope envelope)
    {
        Outbox.Add(new OutboxMessage
        {
            EventId = envelope.EventId,
            CorrelationId = envelope.CorrelationId,
            OccurredAt = envelope.OccurredAt,
            Type = envelope.Type,
            Version = envelope.Version,
            Payload = JsonSerializer.Serialize(envelope, EventEnvelope.Json),
            NextAttemptAt = envelope.OccurredAt,
            TraceParent = Activity.Current?.Id,
            TraceState = Activity.Current?.TraceStateString
        });
    }

    public Task LockOrderAsync(Guid orderId, CancellationToken ct) =>
        Database.ExecuteSqlInterpolatedAsync(
            $"SELECT pg_advisory_xact_lock(hashtextextended({orderId.ToString()}, 0))", ct);
}
