using System.Security.Claims;
using System.Security.Cryptography;
using System.Text;
using System.Text.Encodings.Web;
using Microsoft.AspNetCore.Authentication;
using Microsoft.Extensions.Options;

namespace CommerceMesh.Infrastructure;

internal sealed class InternalAuthenticationHandler(
    IOptionsMonitor<AuthenticationSchemeOptions> options, ILoggerFactory logger, UrlEncoder encoder,
    IConfiguration configuration) : AuthenticationHandler<AuthenticationSchemeOptions>(options, logger, encoder)
{
    protected override Task<AuthenticateResult> HandleAuthenticateAsync()
    {
        if (!Request.Headers.TryGetValue(Platform.ServiceHeader, out var supplied) || supplied.Count != 1)
            return Task.FromResult(AuthenticateResult.NoResult());

        var matches = CryptographicOperations.FixedTimeEquals(
            SHA256.HashData(Encoding.UTF8.GetBytes(supplied.ToString())),
            SHA256.HashData(configuration.Secret("Internal:Key")));
        var result = matches
            ? AuthenticateResult.Success(new AuthenticationTicket(
                new ClaimsPrincipal(new ClaimsIdentity([new Claim("sub", "internal-service")], Scheme.Name)), Scheme.Name))
            : AuthenticateResult.Fail("Invalid service credential.");
        return Task.FromResult(result);
    }
}
