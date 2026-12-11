using CommerceMesh.Infrastructure;

namespace CommerceMesh.Orders.Application;

public interface ICheckoutService
{
    Task<Result<CheckoutResponse>> CreateAsync(Guid customerId, string key, CheckoutRequest request, CancellationToken ct);
}
