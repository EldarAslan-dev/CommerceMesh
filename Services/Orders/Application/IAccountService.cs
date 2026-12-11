using CommerceMesh.Infrastructure;

namespace CommerceMesh.Orders.Application;

public interface IAccountService
{
    Task<Result<AuthResponse>> RegisterAsync(RegisterRequest request, CancellationToken ct);
    Task<Result<AuthResponse>> LoginAsync(LoginRequest request, CancellationToken ct);
}
