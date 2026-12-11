using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Diagnostics.HealthChecks;

namespace CommerceMesh.Infrastructure;

internal sealed class DatabaseHealth<T>(IServiceScopeFactory scopes) : IHealthCheck where T : DbContext
{
    public async Task<HealthCheckResult> CheckHealthAsync(HealthCheckContext context, CancellationToken cancellationToken)
    {
        await using var scope = scopes.CreateAsyncScope();
        var database = scope.ServiceProvider.GetRequiredService<T>().Database;
        return await database.CanConnectAsync(cancellationToken) && !(await database.GetPendingMigrationsAsync(cancellationToken)).Any()
            ? HealthCheckResult.Healthy() : HealthCheckResult.Unhealthy("Database is unavailable or requires migrations.");
    }
}
