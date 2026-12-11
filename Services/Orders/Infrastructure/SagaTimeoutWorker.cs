using CommerceMesh.Orders.Application;
using CommerceMesh.Orders.Domain;
using CommerceMesh.Orders.Persistence;
using Microsoft.EntityFrameworkCore;

namespace CommerceMesh.Orders.Infrastructure;

internal sealed class SagaTimeoutWorker(IServiceScopeFactory scopes, TimeProvider clock, ILogger<SagaTimeoutWorker> logger)
    : BackgroundService
{
    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        using var timer = new PeriodicTimer(TimeSpan.FromSeconds(3), clock);
        while (await timer.WaitForNextTickAsync(stoppingToken))
        {
            try
            {
                await using var discovery = scopes.CreateAsyncScope();
                var now = clock.GetUtcNow();
                var ids = await discovery.ServiceProvider.GetRequiredService<OrdersDbContext>().Sagas.AsNoTracking()
                    .Where(saga => saga.DeadlineAt <= now && saga.Step != SagaStep.Failed && saga.Step != SagaStep.Confirmed)
                    .OrderBy(saga => saga.DeadlineAt).Select(saga => saga.OrderId).Take(50).ToListAsync(stoppingToken);
                foreach (var id in ids)
                {
                    await using var scope = scopes.CreateAsyncScope();
                    var db = scope.ServiceProvider.GetRequiredService<OrdersDbContext>();
                    await using var transaction = await db.Database.BeginTransactionAsync(stoppingToken);
                    await db.LockOrderAsync(id, stoppingToken);
                    await scope.ServiceProvider.GetRequiredService<SagaOrchestrator>().AdvanceExpiredAsync(id, stoppingToken);
                    await db.SaveChangesAsync(stoppingToken);
                    await transaction.CommitAsync(stoppingToken);
                }
            }
            catch (Exception error) when (!stoppingToken.IsCancellationRequested)
            {
                logger.LogWarning("Saga timeout iteration failed with {ErrorType}", error.GetType().Name);
            }
        }
    }
}
