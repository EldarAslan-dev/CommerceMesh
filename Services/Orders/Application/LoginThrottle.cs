using Microsoft.Extensions.Caching.Memory;

namespace CommerceMesh.Orders.Application;

internal sealed class LoginThrottle(TimeProvider clock) : IDisposable
{
    private readonly MemoryCache attempts = new(new MemoryCacheOptions { SizeLimit = 10_000 });
    private readonly object gate = new();

    public bool Accept(string email)
    {
        lock (gate)
        {
            if (!attempts.TryGetValue(email, out Window? window) || window is null || window.End <= clock.GetUtcNow())
            {
                window = new Window(clock.GetUtcNow().AddMinutes(1));
                attempts.Set(email, window, new MemoryCacheEntryOptions
                {
                    Size = 1, AbsoluteExpirationRelativeToNow = TimeSpan.FromMinutes(1)
                });
            }
            return ++window.Count <= 8;
        }
    }

    public void Dispose() => attempts.Dispose();

    private sealed record Window(DateTimeOffset End)
    {
        public int Count { get; set; }
    }
}
