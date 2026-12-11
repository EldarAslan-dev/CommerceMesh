using System.Text.Json;
using CommerceMesh.Contracts;
using CommerceMesh.Infrastructure;
using CommerceMesh.Inventory.Domain;
using CommerceMesh.Inventory.Persistence;

namespace CommerceMesh.Inventory.Application;

public sealed class ReservationService(
    InventoryDbContext db,
    IInventoryRepository repository,
    TimeProvider clock) : IEnvelopeHandler
{
    private const int MaxProducts = 20;
    private const int MaxReservedQuantity = MaxProducts * 99;
    private const string ExpiredReason = "reservation_expired";
    private static readonly TimeSpan ReservationLifetime = TimeSpan.FromMinutes(6);

    public Task HandleAsync(EventEnvelope message, CancellationToken cancellationToken) => message.Type switch
    {
        nameof(ReserveStock) => ReserveAsync(message, message.Read<ReserveStock>(), cancellationToken),
        nameof(CommitReservation) => CommitAsync(message, message.Read<CommitReservation>(), cancellationToken),
        nameof(ReleaseReservation) => ReleaseAsync(message, message.Read<ReleaseReservation>(), cancellationToken),
        _ => throw new JsonException("Unsupported inventory command.")
    };

    public async Task ReportExpiringReservationsAsync(int batchSize, CancellationToken cancellationToken)
    {
        var now = clock.GetUtcNow();
        var reservations = await repository.FindExpiredReservationsAsync(now, batchSize, cancellationToken);
        foreach (var reservation in reservations)
        {
            // Stok yalnız Orders buraxma əmri verdikdən sonra bərpa olunur.
            reservation.ReportExpiry(now);
            Emit(reservation.OrderId, new ReservationCommitRejected(reservation.OrderId, ExpiredReason));
        }

        await db.SaveChangesAsync(cancellationToken);
    }

    private async Task ReserveAsync(EventEnvelope envelope, ReserveStock command, CancellationToken cancellationToken)
    {
        ValidateOrderId(command.OrderId, envelope);
        var orderId = command.OrderId;
        var existing = await repository.FindReservationAsync(orderId, cancellationToken);
        if (await repository.HasCancellationAsync(orderId, cancellationToken) ||
            existing?.State == ReservationState.Released)
        {
            Emit(orderId, new StockRejected(orderId, "reservation_cancelled"), envelope.EventId);
            return;
        }

        if (existing is not null)
        {
            if (existing.State == ReservationState.Rejected)
            {
                Emit(orderId, new StockRejected(orderId, existing.RejectionReason ?? "insufficient_stock"), envelope.EventId);
            }
            else
            {
                Emit(orderId, new StockReserved(orderId, existing.Id), envelope.EventId);
            }

            return;
        }

        if (command.Lines is not { Count: >= 1 and <= MaxProducts } ||
            command.Lines.Any(line => line is null || line.ProductId == Guid.Empty ||
                line.Quantity is < 1 or > MaxReservedQuantity) ||
            command.Lines.Select(line => line.ProductId).Distinct().Count() != command.Lines.Count)
        {
            throw new JsonException("Invalid stock reservation lines.");
        }

        var now = clock.GetUtcNow();
        var stocks = await LockStocksAsync(command.Lines.Select(line => line.ProductId), cancellationToken);
        var reservation = new Reservation
        {
            OrderId = orderId,
            CreatedAt = now,
            ExpiresAt = now + ReservationLifetime
        };
        repository.AddReservation(reservation);

        if (command.Lines.Any(line => !stocks.TryGetValue(line.ProductId, out var stock) ||
            stock.AvailableQty < line.Quantity))
        {
            reservation.State = ReservationState.Rejected;
            reservation.RejectionReason = "insufficient_stock";
            Emit(orderId, new StockRejected(orderId, reservation.RejectionReason), envelope.EventId);
            return;
        }

        reservation.State = ReservationState.Reserved;
        foreach (var line in command.Lines)
        {
            stocks[line.ProductId].Reserve(line.Quantity, now);
            reservation.Lines.Add(new ReservationLine
            {
                ReservationId = reservation.Id,
                ProductId = line.ProductId,
                Quantity = line.Quantity
            });
        }

        Emit(orderId, new StockReserved(orderId, reservation.Id), envelope.EventId);
    }

    private async Task CommitAsync(EventEnvelope envelope, CommitReservation command, CancellationToken cancellationToken)
    {
        ValidateOrderId(command.OrderId, envelope);
        var orderId = command.OrderId;
        var reservation = await repository.FindReservationAsync(orderId, cancellationToken);
        if (reservation?.State == ReservationState.Committed)
        {
            Emit(orderId, new ReservationCommitted(orderId, reservation.Id), envelope.EventId);
            return;
        }

        if (reservation?.State != ReservationState.Reserved)
        {
            var reason = reservation?.State == ReservationState.Released ? "reservation_cancelled" : "reservation_unavailable";
            Emit(orderId, new ReservationCommitRejected(orderId, reason), envelope.EventId);
            return;
        }

        var stocks = await LockStocksAsync(reservation.Lines.Select(line => line.ProductId), cancellationToken);
        var now = clock.GetUtcNow();
        if (reservation.ExpiresAt <= now)
        {
            if (reservation.ExpiryReportedAt is null)
            {
                reservation.ReportExpiry(now);
            }

            Emit(orderId, new ReservationCommitRejected(orderId, ExpiredReason), envelope.EventId);
            return;
        }

        foreach (var line in reservation.Lines)
        {
            stocks[line.ProductId].Commit(line.Quantity, now);
        }

        reservation.TransitionTo(ReservationState.Committed, now);
        Emit(orderId, new ReservationCommitted(orderId, reservation.Id), envelope.EventId);
    }

    private async Task ReleaseAsync(EventEnvelope envelope, ReleaseReservation command, CancellationToken cancellationToken)
    {
        ValidateOrderId(command.OrderId, envelope);
        var orderId = command.OrderId;
        var reservation = await repository.FindReservationAsync(orderId, cancellationToken);
        var now = clock.GetUtcNow();
        if (!await repository.HasCancellationAsync(orderId, cancellationToken))
        {
            repository.AddCancellation(new ReservationCancellation { OrderId = orderId, CreatedAt = now });
        }

        if (reservation?.State is ReservationState.Reserved or ReservationState.Committed)
        {
            var wasCommitted = reservation.State == ReservationState.Committed;
            var stocks = await LockStocksAsync(reservation.Lines.Select(line => line.ProductId), cancellationToken);
            foreach (var line in reservation.Lines)
            {
                stocks[line.ProductId].Release(line.Quantity, wasCommitted, now);
            }

            reservation.TransitionTo(ReservationState.Released, now);
        }

        Emit(orderId, new ReservationReleased(orderId, reservation?.Id), envelope.EventId);
    }

    private async Task<Dictionary<Guid, Stock>> LockStocksAsync(
        IEnumerable<Guid> productIds,
        CancellationToken cancellationToken) =>
        (await repository.LockStocksAsync(productIds.ToArray(), cancellationToken))
            .ToDictionary(stock => stock.ProductId);

    private void Emit<T>(Guid orderId, T payload, Guid? causationId = null) =>
        db.Enqueue(EventEnvelope.Create(orderId, payload, causationId));

    private static void ValidateOrderId(Guid orderId, EventEnvelope envelope)
    {
        if (orderId == Guid.Empty || orderId != envelope.CorrelationId)
        {
            throw new JsonException("Invalid inventory command order ID.");
        }
    }
}
