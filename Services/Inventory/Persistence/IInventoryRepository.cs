using CommerceMesh.Inventory.Application;
using CommerceMesh.Inventory.Domain;

namespace CommerceMesh.Inventory.Persistence;

public interface IInventoryRepository
{
    Task<Stock?> FindStockAsync(Guid productId, CancellationToken cancellationToken);
    Task<List<Stock>> LockStocksAsync(Guid[] productIds, CancellationToken cancellationToken);
    Task<StockPage> ListStockAsync(int page, int pageSize, CancellationToken cancellationToken);
    Task<Reservation?> FindReservationAsync(Guid orderId, CancellationToken cancellationToken);
    Task<bool> HasCancellationAsync(Guid orderId, CancellationToken cancellationToken);
    Task<List<Reservation>> FindExpiredReservationsAsync(DateTimeOffset now, int limit, CancellationToken cancellationToken);
    Task SeedAsync(IEnumerable<StockSeedItem> items, DateTimeOffset now, CancellationToken cancellationToken);
    void AddStock(Stock stock);
    void AddAdjustment(StockAdjustment adjustment);
    void AddReservation(Reservation reservation);
    void AddCancellation(ReservationCancellation cancellation);
}
