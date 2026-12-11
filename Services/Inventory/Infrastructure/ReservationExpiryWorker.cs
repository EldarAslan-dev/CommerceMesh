using CommerceMesh.Inventory.Application;
using Microsoft.EntityFrameworkCore;
using Npgsql;

namespace CommerceMesh.Inventory.Infrastructure;

public sealed class ReservationExpiryWorker(
    IServiceScopeFactory scopes,
    TimeProvider clock,
    ILogger<ReservationExpiryWorker> logger) : BackgroundService
{
    private const int BatchSize = 50;
    private static readonly TimeSpan PollInterval = TimeSpan.FromSeconds(15);

    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        using var poll = new PeriodicTimer(PollInterval, clock);
        while (await poll.WaitForNextTickAsync(stoppingToken))
        {
            try
            {
                await using var scope = scopes.CreateAsyncScope();
                var reservations = scope.ServiceProvider.GetRequiredService<ReservationService>();
                await reservations.ReportExpiringReservationsAsync(BatchSize, stoppingToken);
            }
            catch (DbUpdateConcurrencyException)
            {
                logger.LogDebug("Reservation expiry batch changed concurrently.");
            }
            catch (DbUpdateException exception) when (exception.InnerException is NpgsqlException { IsTransient: true })
            {
                logger.LogWarning("Temporary database failure while recording expired reservations.");
            }
            catch (NpgsqlException exception) when (exception.IsTransient)
            {
                logger.LogWarning("Temporary database failure while finding expired reservations.");
            }
        }
    }
}
