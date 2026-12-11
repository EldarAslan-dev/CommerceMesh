using Microsoft.EntityFrameworkCore;

namespace CommerceMesh.Infrastructure;

internal static class MessagingRegistration
{
    public static void AddMessaging<T>(this WebApplicationBuilder builder, string service) where T : MessagingDbContext
    {
        builder.Services.AddSingleton(new BrokerTopology(builder.Configuration, service));
        builder.Services.AddHostedService<InboxConsumer<T>>();
        builder.Services.AddHostedService<OutboxWorker<T>>();
        builder.Services.AddHealthChecks().AddCheck<DatabaseHealth<T>>("database", tags: ["ready"])
            .AddCheck<BrokerTopology>("rabbitmq", tags: ["ready"]);
    }

    public static async Task<bool> RunDatabaseCommandAsync<T>(this WebApplication app, string[] args,
        Func<IServiceProvider, Task>? seed = null) where T : MessagingDbContext
    {
        if (!args.Contains("--migrate") && !args.Contains("--seed") &&
            !args.Contains("--replay-outbox") && !args.Contains("--replay-inbox"))
            return false;
        await using var scope = app.Services.CreateAsyncScope();
        var db = scope.ServiceProvider.GetRequiredService<T>();
        var ct = app.Lifetime.ApplicationStopping;
        if (args.Contains("--migrate"))
            await db.Database.MigrateAsync(ct);
        if (args.Contains("--seed") && seed is not null)
            await seed(scope.ServiceProvider);
        var index = Array.IndexOf(args, "--replay-outbox");
        if (index >= 0)
        {
            if (args.Length <= index + 1 || !Guid.TryParse(args[index + 1], out var id))
                throw new ArgumentException("--replay-outbox requires an event ID.");
            var reset = await db.Outbox.Where(row => row.State == OutboxState.DeadLetter && row.EventId == id)
                .ExecuteUpdateAsync(update => update.SetProperty(row => row.State, OutboxState.Pending)
                    .SetProperty(row => row.Attempts, 0).SetProperty(row => row.NextAttemptAt, DateTimeOffset.UtcNow), ct);
            Console.WriteLine($"Dead-letter outbox rows reset: {reset}");
        }
        index = Array.IndexOf(args, "--replay-inbox");
        if (index >= 0)
        {
            if (args.Length <= index + 1 || !Guid.TryParse(args[index + 1], out var id))
                throw new ArgumentException("--replay-inbox requires an event ID.");
            var broker = scope.ServiceProvider.GetRequiredService<BrokerTopology>();
            var replayed = await DeadLetterReplay.RunAsync(db, broker, id, ct);
            Console.WriteLine(replayed ? "Consumer dead letter republished." : "No eligible consumer dead letter in the first 100 deliveries.");
        }
        return true;
    }
}
