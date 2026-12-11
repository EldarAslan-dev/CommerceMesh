using CommerceMesh.Infrastructure;
using CommerceMesh.Orders.Application;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace CommerceMesh.Orders.Api;

[ApiController]
[Route("api/auth")]
[AllowAnonymous]
public sealed class AuthController(IAccountService accounts) : ControllerBase
{
    [HttpPost("register")]
    public async Task<ActionResult<AuthResponse>> Register(RegisterRequest request, CancellationToken ct)
    {
        var result = await accounts.RegisterAsync(request, ct);
        if (result.Error is { } error)
            return this.Problem(error);
        return StatusCode(StatusCodes.Status201Created, result.Value);
    }

    [HttpPost("login")]
    public async Task<ActionResult<AuthResponse>> Login(LoginRequest request, CancellationToken ct)
    {
        var result = await accounts.LoginAsync(request, ct);
        if (result.Error is { } error)
            return this.Problem(error);
        return Ok(result.Value);
    }
}
