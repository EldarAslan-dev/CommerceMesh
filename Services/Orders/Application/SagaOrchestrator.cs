using System.Text.Json;
using CommerceMesh.Contracts;
using CommerceMesh.Infrastructure;
using CommerceMesh.Orders.Domain;
using CommerceMesh.Orders.Persistence;
using Microsoft.EntityFrameworkCore;

namespace CommerceMesh.Orders.Application;

internal sealed class SagaOrchestrator(OrdersDbContext db, TimeProvider clock) : IEnvelopeHandler, ISagaOperator
{
    public static readonly TimeSpan StepTimeout = TimeSpan.FromMinutes(2);
    private const int MaxRetries = 3;

    public async Task HandleAsync(EventEnvelope message, CancellationToken ct)
    {
        var saga = await LoadAsync(message.CorrelationId, ct);
        if (saga is null)
            throw new JsonException("No order for event correlation.");
        Validate(saga, message);
        if (message.Type == nameof(OrderCreated))
            return;

        if (!Apply(saga, message))
        {
            db.PendingSagaEvents.Add(new PendingSagaEvent
            {
                EventId = message.EventId, OrderId = saga.OrderId, OccurredAt = message.OccurredAt,
                Envelope = JsonSerializer.Serialize(message, EventEnvelope.Json)
            });
            Record(saga, $"Deferred:{message.Type}", message.EventId);
        }
        else
        {
            await ReconcileAsync(saga, ct);
        }
    }

    public async Task AdvanceExpiredAsync(Guid id, CancellationToken ct)
    {
        var saga = await LoadAsync(id, ct);
        if (saga is null || IsTerminal(saga) || saga.DeadlineAt > clock.GetUtcNow())
            return;
        if (saga.Retries < MaxRetries)
        {
            await RetryStepAsync(saga, ct);
            saga.Retries++;
            Record(saga, "StepRetried", reason: saga.Step.ToString());
        }
        else if (saga.Step == SagaStep.Compensating)
        {
            saga.DeadlineAt = DateTimeOffset.MaxValue;
            Record(saga, "CompensationRetryExhausted");
        }
        else
        {
            BeginCompensation(saga, "step_timeout", saga.Step != SagaStep.AwaitingStock);
        }
        await ReconcileAsync(saga, ct);
    }

    public async Task<Result<long>> RetryAsync(Guid id, long expectedVersion, string? reason, CancellationToken ct)
    {
        if (expectedVersion < 1 || string.IsNullOrWhiteSpace(reason) || reason.Length > 500)
            return Result<long>.Fail(400, "A reason and a positive expected version are required.");
        await using var transaction = await db.Database.BeginTransactionAsync(ct);
        await db.LockOrderAsync(id, ct);
        var saga = await LoadAsync(id, ct);
        if (saga is null)
            return Result<long>.Fail(404, "Saga not found.");
        if (saga.Version != expectedVersion || saga.Step != SagaStep.Compensating)
            return Result<long>.Fail(409, "The saga version or step does not allow retry.");

        saga.Retries = 0;
        await RetryStepAsync(saga, ct);
        Record(saga, "OperatorRetry", reason: reason.Trim());
        await ReconcileAsync(saga, ct);
        await db.SaveChangesAsync(ct);
        await transaction.CommitAsync(ct);
        return Result<long>.Ok(saga.Version);
    }

    private Task<SagaState?> LoadAsync(Guid id, CancellationToken ct) =>
        db.Sagas.Include(state => state.Order).SingleOrDefaultAsync(state => state.OrderId == id, ct);

    private bool Apply(SagaState saga, EventEnvelope message)
    {
        var id = saga.OrderId;
        if (IsTerminal(saga))
        {
            Record(saga, $"Late:{message.Type}", message.EventId);
            return true;
        }

        switch (message.Type)
        {
            case nameof(StockReserved) when saga.Step == SagaStep.AwaitingStock:
                saga.ReservationId = message.Read<StockReserved>().ReservationId;
                Transition(saga, SagaStep.AwaitingPayment, OrderStatus.StockReserved);
                Enqueue(saga, new ChargeSandbox(id, saga.Order.TotalMinor, saga.Order.Scenario), message.EventId);
                break;
            case nameof(StockRejected) when saga.Step == SagaStep.AwaitingStock:
                saga.FailureCode = message.Read<StockRejected>().Reason;
                Transition(saga, SagaStep.Failed, OrderStatus.Failed);
                break;
            case nameof(PaymentSucceeded) when saga.Step == SagaStep.AwaitingPayment:
                var payment = message.Read<PaymentSucceeded>();
                saga.PaymentId = payment.PaymentId;
                Transition(saga, SagaStep.AwaitingCommit, OrderStatus.Paid);
                Enqueue(saga, new CommitReservation(id), message.EventId);
                break;
            case nameof(PaymentFailed) when saga.Step == SagaStep.AwaitingPayment:
                var declined = message.Read<PaymentFailed>();
                saga.PaymentId = declined.PaymentId;
                BeginCompensation(saga, declined.Reason, refund: false, message.EventId);
                break;
            case nameof(ReservationCommitted) when saga.Step == SagaStep.AwaitingCommit:
                if (saga.ReservationId != message.Read<ReservationCommitted>().ReservationId)
                    throw new JsonException("Commit outcome does not match the reservation.");
                Transition(saga, SagaStep.Confirmed, OrderStatus.Confirmed);
                break;
            case nameof(ReservationCommitRejected):
                var rejection = message.Read<ReservationCommitRejected>();
                if (saga.Step == SagaStep.Compensating)
                    break;
                if (saga.Step != SagaStep.AwaitingCommit && rejection.Reason != "reservation_expired")
                    return false;
                BeginCompensation(saga, rejection.Reason, saga.Step != SagaStep.AwaitingStock, message.EventId);
                break;
            case nameof(ReservationReleased) when saga.Step == SagaStep.Compensating:
                message.Read<ReservationReleased>();
                saga.AwaitingRelease = false;
                FinishCompensation(saga);
                break;
            case nameof(PaymentRefunded) when saga.Step == SagaStep.Compensating:
                message.Read<PaymentRefunded>();
                saga.AwaitingRefund = false;
                FinishCompensation(saga);
                break;
            case nameof(PaymentSucceeded) when saga.Step == SagaStep.Compensating:
                var late = message.Read<PaymentSucceeded>();
                saga.PaymentId ??= late.PaymentId;
                saga.AwaitingRefund = true;
                Enqueue(saga, new RefundSandbox(id), message.EventId);
                break;
            case nameof(ReservationCommitted) or nameof(StockReserved) when saga.Step == SagaStep.Compensating:
                if (saga.AwaitingRelease)
                    Enqueue(saga, new ReleaseReservation(id), message.EventId);
                break;
            case nameof(StockReserved) when saga.Step is SagaStep.AwaitingPayment or SagaStep.AwaitingCommit:
            case nameof(PaymentSucceeded) when saga.Step == SagaStep.AwaitingCommit:
            case nameof(PaymentFailed) or nameof(StockRejected) when saga.Step == SagaStep.Compensating:
                break;
            default:
                return false;
        }
        Record(saga, message.Type, message.EventId);
        return true;
    }

    private async Task ReconcileAsync(SagaState saga, CancellationToken ct)
    {
        var deferred = await db.PendingSagaEvents.Where(entry => entry.OrderId == saga.OrderId)
            .OrderBy(entry => entry.OccurredAt).ThenBy(entry => entry.EventId).Take(100).ToListAsync(ct);
        bool progressed;
        do
        {
            progressed = false;
            foreach (var entry in deferred.ToArray())
            {
                try
                {
                    var envelope = JsonSerializer.Deserialize<EventEnvelope>(entry.Envelope, EventEnvelope.Json)
                        ?? throw new JsonException("Deferred event is empty.");
                    Validate(saga, envelope);
                    if (!Apply(saga, envelope))
                        continue;
                }
                catch (JsonException)
                {
                    Record(saga, "RejectedDeferredEvent", entry.EventId, "invalid_payload");
                }
                db.PendingSagaEvents.Remove(entry);
                deferred.Remove(entry);
                progressed = true;
            }
        }
        while (progressed && deferred.Count > 0);
    }

    private static void Validate(SagaState saga, EventEnvelope message)
    {
        var valid = message.Type switch
        {
            nameof(OrderCreated) => message.Read<OrderCreated>().TotalMinor == saga.Order.TotalMinor,
            nameof(StockReserved) => message.Read<StockReserved>().ReservationId != Guid.Empty,
            nameof(StockRejected) => IsReason(message.Read<StockRejected>().Reason),
            nameof(PaymentSucceeded) => message.Read<PaymentSucceeded>() is { } payment &&
                payment.PaymentId != Guid.Empty && payment.AmountMinor == saga.Order.TotalMinor,
            nameof(PaymentFailed) => message.Read<PaymentFailed>() is { } decline &&
                decline.PaymentId != Guid.Empty && IsReason(decline.Reason),
            nameof(ReservationCommitted) => message.Read<ReservationCommitted>().ReservationId != Guid.Empty,
            nameof(ReservationCommitRejected) => IsReason(message.Read<ReservationCommitRejected>().Reason),
            nameof(ReservationReleased) => message.Read<ReservationReleased>().ReservationId != Guid.Empty,
            nameof(PaymentRefunded) => message.Read<PaymentRefunded>() is { } refund && refund.PaymentId != Guid.Empty &&
                (refund.AmountMinor == 0 || refund.PaymentId.HasValue && refund.AmountMinor == saga.Order.TotalMinor),
            _ => false
        };
        if (!valid)
            throw new JsonException("Invalid saga outcome.");
    }

    private static bool IsReason(string? reason) => !string.IsNullOrWhiteSpace(reason) && reason.Length <= 100;

    private async Task RetryStepAsync(SagaState saga, CancellationToken ct)
    {
        var id = saga.OrderId;
        switch (saga.Step)
        {
            case SagaStep.AwaitingStock:
                var lines = await db.Set<OrderLine>().Where(line => line.OrderId == id).OrderBy(line => line.ProductId)
                    .Select(line => new StockItem(line.ProductId, line.Qty)).ToListAsync(ct);
                Enqueue(saga, new ReserveStock(id, lines), saga.LastEventId);
                break;
            case SagaStep.AwaitingPayment:
                Enqueue(saga, new ChargeSandbox(id, saga.Order.TotalMinor, saga.Order.Scenario), saga.LastEventId);
                break;
            case SagaStep.AwaitingCommit:
                Enqueue(saga, new CommitReservation(id), saga.LastEventId);
                break;
            case SagaStep.Compensating:
                RequestCompensation(saga, saga.LastEventId);
                break;
        }
        saga.DeadlineAt = clock.GetUtcNow() + StepTimeout;
    }

    private void BeginCompensation(SagaState saga, string reason, bool refund, Guid? eventId = null)
    {
        saga.FailureCode = reason;
        saga.AwaitingRelease = true;
        saga.AwaitingRefund = refund;
        Transition(saga, SagaStep.Compensating, OrderStatus.Compensating);
        RequestCompensation(saga, eventId);
        Record(saga, "CompensationStarted", reason: reason);
    }

    private void RequestCompensation(SagaState saga, Guid? eventId)
    {
        if (saga.AwaitingRelease)
            Enqueue(saga, new ReleaseReservation(saga.OrderId), eventId);
        if (saga.AwaitingRefund)
            Enqueue(saga, new RefundSandbox(saga.OrderId), eventId);
    }

    private void FinishCompensation(SagaState saga)
    {
        if (!saga.AwaitingRelease && !saga.AwaitingRefund)
            Transition(saga, SagaStep.Failed, OrderStatus.Failed);
    }

    private void Transition(SagaState saga, SagaStep step, OrderStatus status)
    {
        saga.Step = step;
        saga.Order.Status = status;
        saga.Order.Version++;
        saga.Order.UpdatedAt = clock.GetUtcNow();
        saga.Retries = 0;
        saga.DeadlineAt = IsTerminal(saga) ? DateTimeOffset.MaxValue : clock.GetUtcNow() + StepTimeout;
    }

    private void Record(SagaState saga, string type, Guid? eventId = null, string? reason = null)
    {
        saga.Version++;
        if (eventId is not null)
            saga.LastEventId = eventId;
        db.SagaEvents.Add(new SagaEvent
        {
            OrderId = saga.OrderId, Sequence = ++saga.Sequence, Type = type, EventId = eventId, Reason = reason,
            CreatedAt = clock.GetUtcNow(), CorrelationId = saga.OrderId
        });
    }

    private void Enqueue<T>(SagaState saga, T payload, Guid? eventId) => db.Enqueue(EventEnvelope.Create(saga.OrderId, payload, eventId));

    private static bool IsTerminal(SagaState saga) => saga.Step is SagaStep.Confirmed or SagaStep.Failed;
}
