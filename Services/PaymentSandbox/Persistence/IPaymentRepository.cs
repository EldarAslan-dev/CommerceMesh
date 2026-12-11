using CommerceMesh.PaymentSandbox.Domain;

namespace CommerceMesh.PaymentSandbox.Persistence;

public interface IPaymentRepository
{
    Task<PaymentAttempt?> FindAttemptAsync(Guid orderId, CancellationToken cancellationToken);
    Task<bool> HasCancellationAsync(Guid orderId, CancellationToken cancellationToken);
    void AddAttempt(PaymentAttempt attempt);
    void AddRefund(Refund refund);
    void AddCancellation(PaymentCancellation cancellation);
}
