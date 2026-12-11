using Microsoft.Extensions.Diagnostics.HealthChecks;

namespace CommerceMesh.Gateway;

internal sealed class DownstreamHealth(ServiceDirectory services, IHttpClientFactory clients) : IHealthCheck
{
    public async Task<HealthCheckResult> CheckHealthAsync(HealthCheckContext context, CancellationToken cancellationToken)
    {
        using var client = clients.CreateClient("ServiceHealth");
        var statuses = await services.CheckAsync(client, cancellationToken);
        return statuses.All(status => status.Status == "Ready") ? HealthCheckResult.Healthy() : HealthCheckResult.Unhealthy();
    }
}
