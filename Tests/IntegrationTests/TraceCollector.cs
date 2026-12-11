using System.Collections.Concurrent;
using System.Text;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Http;
using Microsoft.Extensions.Logging;

namespace CommerceMesh.Tests.IntegrationTests;

internal sealed class TraceCollector : IAsyncDisposable
{
    private readonly WebApplication app;
    private readonly ConcurrentQueue<byte[]> bodies = new();

    public TraceCollector(string address)
    {
        var builder = WebApplication.CreateSlimBuilder();
        builder.WebHost.UseUrls(address);
        builder.Logging.ClearProviders();
        app = builder.Build();
        app.MapPost("/v1/traces", CollectAsync);
    }

    public Task StartAsync() => app.StartAsync();

    public bool Received(string service, string traceId)
    {
        var name = Encoding.UTF8.GetBytes(service);
        var id = Convert.FromHexString(traceId);
        return bodies.Any(body => body.AsSpan().IndexOf(name) >= 0 && body.AsSpan().IndexOf(id) >= 0);
    }

    public ValueTask DisposeAsync() => app.DisposeAsync();

    private async Task CollectAsync(HttpContext context)
    {
        using var copy = new MemoryStream();
        await context.Request.Body.CopyToAsync(copy, context.RequestAborted);
        bodies.Enqueue(copy.ToArray());
        while (bodies.Count > 200)
            bodies.TryDequeue(out _);
        context.Response.StatusCode = StatusCodes.Status200OK;
        context.Response.ContentType = "application/x-protobuf";
    }
}
