namespace CommerceMesh.Gateway;

public sealed class ServiceDirectory(IReadOnlyDictionary<string, Uri> origins)
{
    public async Task<IReadOnlyList<ServiceHealthResponse>> CheckAsync(HttpClient client, CancellationToken ct) =>
        await Task.WhenAll(origins.Select(async entry =>
        {
            var target = new Uri(entry.Value, "/health/ready");
            try
            {
                using var response = await client.GetAsync(target, HttpCompletionOption.ResponseHeadersRead, ct);
                return new ServiceHealthResponse(entry.Key, response.IsSuccessStatusCode ? "Ready" : "Unavailable", DateTimeOffset.UtcNow);
            }
            catch (Exception error) when (error is HttpRequestException || (error is OperationCanceledException && !ct.IsCancellationRequested))
            {
                return new ServiceHealthResponse(entry.Key, "Unavailable", DateTimeOffset.UtcNow);
            }
        }));
}
