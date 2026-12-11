using CommerceMesh.PaymentSandbox.Domain;
using Microsoft.EntityFrameworkCore;

namespace CommerceMesh.PaymentSandbox.Persistence;

public sealed class PaymentRepository(PaymentDbContext db) : IPaymentRepository
{
    public Task<PaymentAttempt?> FindAttemptAsync(Guid orderId, CancellationToken cancellationToken) =>
        db.Attempts.SingleOrDefaultAsync(attempt => attempt.OrderId == orderId, cancellationToken);

    public Task<bool> HasCancellationAsync(Guid orderId, CancellationToken cancellationToken) =>
        db.PaymentCancellations.AnyAsync(cancellation => cancellation.OrderId == orderId, cancellationToken);

    public void AddAttempt(PaymentAttempt attempt) => db.Attempts.Add(attempt);
    public void AddRefund(Refund refund) => db.Refunds.Add(refund);
    public void AddCancellation(PaymentCancellation cancellation) => db.PaymentCancellations.Add(cancellation);
}
