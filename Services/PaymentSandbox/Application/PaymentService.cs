using System.Text.Json;
using CommerceMesh.Contracts;
using CommerceMesh.Infrastructure;
using CommerceMesh.PaymentSandbox.Domain;
using CommerceMesh.PaymentSandbox.Persistence;

namespace CommerceMesh.PaymentSandbox.Application;

public sealed class PaymentService(
    PaymentDbContext db,
    IPaymentRepository repository,
    TimeProvider clock) : IEnvelopeHandler
{
    public Task HandleAsync(EventEnvelope message, CancellationToken cancellationToken) => message.Type switch
    {
        nameof(ChargeSandbox) => ChargeAsync(message, message.Read<ChargeSandbox>(), cancellationToken),
        nameof(RefundSandbox) => RefundAsync(message, message.Read<RefundSandbox>(), cancellationToken),
        _ => throw new JsonException("Unsupported payment command.")
    };

    private async Task ChargeAsync(EventEnvelope envelope, ChargeSandbox command, CancellationToken cancellationToken)
    {
        ValidateOrderId(command.OrderId, envelope);
        if (command.TotalMinor < 0 || !Enum.IsDefined(command.Scenario))
        {
            throw new JsonException("Invalid sandbox payment command.");
        }

        var orderId = command.OrderId;
        var attempt = await repository.FindAttemptAsync(orderId, cancellationToken);
        if (await repository.HasCancellationAsync(orderId, cancellationToken))
        {
            AcknowledgeRefund(envelope, orderId, attempt);
            return;
        }

        if (attempt is null)
        {
            attempt = new PaymentAttempt
            {
                OrderId = orderId,
                AmountMinor = command.TotalMinor,
                State = command.Scenario == PaymentScenario.Success ? PaymentState.Paid : PaymentState.Failed,
                CreatedAt = clock.GetUtcNow()
            };
            repository.AddAttempt(attempt);
        }

        switch (attempt.State)
        {
            case PaymentState.Paid:
                Emit(envelope, orderId, new PaymentSucceeded(orderId, attempt.Id, attempt.AmountMinor));
                break;
            case PaymentState.Failed:
                Emit(envelope, orderId, new PaymentFailed(orderId, attempt.Id, "sandbox_declined"));
                break;
            case PaymentState.Refunded:
                AcknowledgeRefund(envelope, orderId, attempt);
                break;
        }
    }

    private async Task RefundAsync(EventEnvelope envelope, RefundSandbox command, CancellationToken cancellationToken)
    {
        ValidateOrderId(command.OrderId, envelope);
        var orderId = command.OrderId;
        var attempt = await repository.FindAttemptAsync(orderId, cancellationToken);
        var now = clock.GetUtcNow();
        if (!await repository.HasCancellationAsync(orderId, cancellationToken))
        {
            repository.AddCancellation(new PaymentCancellation { OrderId = orderId, CreatedAt = now });
        }

        if (attempt?.State == PaymentState.Paid)
        {
            repository.AddRefund(new Refund { PaymentId = attempt.Id, AmountMinor = attempt.AmountMinor, CreatedAt = now });
            attempt.MarkRefunded(now);
        }

        AcknowledgeRefund(envelope, orderId, attempt);
    }

    private void AcknowledgeRefund(EventEnvelope envelope, Guid orderId, PaymentAttempt? attempt)
    {
        var refundedAmount = attempt?.State == PaymentState.Refunded ? attempt.AmountMinor : 0;
        Emit(envelope, orderId, new PaymentRefunded(orderId, attempt?.Id, refundedAmount));
    }

    private void Emit<T>(EventEnvelope envelope, Guid orderId, T payload) =>
        db.Enqueue(EventEnvelope.Create(orderId, payload, envelope.EventId));

    private static void ValidateOrderId(Guid orderId, EventEnvelope envelope)
    {
        if (orderId == Guid.Empty || orderId != envelope.CorrelationId)
        {
            throw new JsonException("Invalid payment command order ID.");
        }
    }
}
