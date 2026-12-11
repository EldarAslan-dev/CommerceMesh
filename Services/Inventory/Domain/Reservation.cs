using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace CommerceMesh.Inventory.Domain;

public sealed class Reservation
{
    public Guid Id { get; set; } = Guid.NewGuid();
    public Guid OrderId { get; set; }
    public ReservationState State { get; set; }
    public string? RejectionReason { get; set; }
    public DateTimeOffset ExpiresAt { get; set; }
    public DateTimeOffset? ExpiryReportedAt { get; set; }
    public long Version { get; set; } = 1;
    public DateTimeOffset CreatedAt { get; set; }
    public DateTimeOffset? UpdatedAt { get; set; }
    public List<ReservationLine> Lines { get; } = [];

    public void TransitionTo(ReservationState nextState, DateTimeOffset now)
    {
        State = nextState;
        MarkChanged(now);
    }

    public void ReportExpiry(DateTimeOffset now)
    {
        ExpiryReportedAt = now;
        MarkChanged(now);
    }

    private void MarkChanged(DateTimeOffset now)
    {
        UpdatedAt = now;
        Version++;
    }
}

internal sealed class ReservationConfiguration : IEntityTypeConfiguration<Reservation>
{
    public void Configure(EntityTypeBuilder<Reservation> builder)
    {
        builder.ToTable("Reservations", table =>
        {
            table.HasCheckConstraint("CK_Reservation_State", "\"State\" IN ('Reserved','Committed','Released','Rejected')");
            table.HasCheckConstraint("CK_Reservation_Version", "\"Version\" > 0");
        });
        builder.HasIndex(reservation => reservation.OrderId).IsUnique();
        builder.HasIndex(reservation => new { reservation.State, reservation.ExpiresAt, reservation.Id })
            .HasFilter("\"ExpiryReportedAt\" IS NULL");
        builder.Property(reservation => reservation.State).HasConversion<string>().HasMaxLength(20);
        builder.Property(reservation => reservation.Version).IsConcurrencyToken();
        builder.Property(reservation => reservation.RejectionReason).HasMaxLength(200);
        builder.HasMany(reservation => reservation.Lines).WithOne()
            .HasForeignKey(line => line.ReservationId).OnDelete(DeleteBehavior.Restrict);
    }
}
