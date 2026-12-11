using System.IdentityModel.Tokens.Jwt;
using System.Security.Claims;
using System.Text;
using CommerceMesh.Infrastructure;
using CommerceMesh.Orders.Domain;
using CommerceMesh.Orders.Persistence;
using Microsoft.EntityFrameworkCore;
using Microsoft.IdentityModel.Tokens;
using Npgsql;

namespace CommerceMesh.Orders.Application;

internal sealed class AccountService(OrdersDbContext db, IConfiguration config, TimeProvider clock, LoginThrottle limiter) : IAccountService
{
    private const int WorkFactor = 11;
    private static readonly string DummyHash = BCrypt.Net.BCrypt.HashPassword(Guid.NewGuid().ToString(), WorkFactor);

    public async Task<Result<AuthResponse>> RegisterAsync(RegisterRequest request, CancellationToken ct)
    {
        if (!ValidPassword(request.Password) || string.IsNullOrWhiteSpace(request.FullName))
            return Result<AuthResponse>.Fail(400, "Supply a name and a password of 12–72 UTF-8 bytes.");
        var account = Create(request.FullName, request.Email, request.Password, AccountRole.Customer, clock.GetUtcNow());
        db.Accounts.Add(account);
        try
        {
            await db.SaveChangesAsync(ct);
        }
        catch (DbUpdateException error) when (error.InnerException is PostgresException
            { SqlState: PostgresErrorCodes.UniqueViolation, ConstraintName: "IX_Accounts_NormalizedEmail" })
        {
            return Result<AuthResponse>.Fail(409, "The account could not be registered.");
        }
        return Result<AuthResponse>.Ok(Issue(account));
    }

    public async Task<Result<AuthResponse>> LoginAsync(LoginRequest request, CancellationToken ct)
    {
        var email = Normalize(request.Email);
        if (!limiter.Accept(email))
            return Result<AuthResponse>.Fail(429, "Too many login attempts. Try again later.");
        if (!ValidPassword(request.Password))
            return Result<AuthResponse>.Fail(401, "Invalid credentials.");
        var account = await db.Accounts.AsNoTracking().SingleOrDefaultAsync(row => row.NormalizedEmail == email, ct);
        var passwordMatches = BCrypt.Net.BCrypt.Verify(request.Password, account?.PasswordHash ?? DummyHash);
        return passwordMatches && account is { IsActive: true }
            ? Result<AuthResponse>.Ok(Issue(account))
            : Result<AuthResponse>.Fail(401, "Invalid credentials.");
    }

    private AuthResponse Issue(Account account)
    {
        var now = clock.GetUtcNow();
        var expiresAt = now.AddMinutes(15);
        var role = account.Role.ToString();
        var token = new JwtSecurityToken(config.Required("Jwt:Issuer"), config.Required("Jwt:Audience"),
            [new Claim("sub", account.Id.ToString()), new Claim("role", role)],
            now.UtcDateTime, expiresAt.UtcDateTime,
            new SigningCredentials(new SymmetricSecurityKey(config.Secret("Jwt:Key")), SecurityAlgorithms.HmacSha256));
        return new AuthResponse(new JwtSecurityTokenHandler().WriteToken(token), expiresAt,
            new AccountResponse(account.Id, account.FullName, account.Email, [role]));
    }

    public static bool ValidPassword(string password) => Encoding.UTF8.GetByteCount(password) is >= 12 and <= 72
        && !string.IsNullOrWhiteSpace(password) && !password.Contains('\0');

    public static string Normalize(string email) => email.Trim().ToUpperInvariant();

    public static Account Create(string name, string email, string password, AccountRole role, DateTimeOffset now) =>
        new()
        {
            FullName = name.Trim(), Email = email.Trim(), NormalizedEmail = Normalize(email),
            PasswordHash = BCrypt.Net.BCrypt.HashPassword(password, WorkFactor), Role = role, CreatedAt = now
        };
}
