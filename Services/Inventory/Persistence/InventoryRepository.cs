using CommerceMesh.Inventory.Application;
using CommerceMesh.Inventory.Domain;
using Microsoft.EntityFrameworkCore;

namespace CommerceMesh.Inventory.Persistence;

public sealed class InventoryRepository(InventoryDbContext db) : IInventoryRepository
{
    public Task<Stock?> FindStockAsync(Guid productId, CancellationToken cancellationToken) =>
        db.Stocks.SingleOrDefaultAsync(stock => stock.ProductId == productId, cancellationToken);

    public Task<List<Stock>> LockStocksAsync(Guid[] productIds, CancellationToken cancellationToken) =>
        db.Stocks.FromSqlInterpolated($"""
            SELECT * FROM "Stock"
            WHERE "ProductId" = ANY ({productIds})
            ORDER BY "ProductId"
            FOR UPDATE
            """).ToListAsync(cancellationToken);

    public async Task<StockPage> ListStockAsync(int page, int pageSize, CancellationToken cancellationToken)
    {
        var offset = ((long)page - 1) * pageSize;
        List<StockResponse> items = offset > int.MaxValue
            ? []
            : await db.Stocks.AsNoTracking()
                .OrderByDescending(stock => stock.CreatedAt).ThenBy(stock => stock.ProductId)
                .Skip((int)offset).Take(pageSize)
                .Select(stock => new StockResponse(stock.ProductId, stock.AvailableQty, stock.ReservedQty, stock.Version))
                .ToListAsync(cancellationToken);
        var totalCount = await db.Stocks.CountAsync(cancellationToken);
        return new StockPage(items, page, pageSize, totalCount);
    }

    public Task<Reservation?> FindReservationAsync(Guid orderId, CancellationToken cancellationToken) =>
        db.Reservations.Include(reservation => reservation.Lines)
            .SingleOrDefaultAsync(reservation => reservation.OrderId == orderId, cancellationToken);

    public Task<bool> HasCancellationAsync(Guid orderId, CancellationToken cancellationToken) =>
        db.ReservationCancellations.AnyAsync(cancellation => cancellation.OrderId == orderId, cancellationToken);

    public Task<List<Reservation>> FindExpiredReservationsAsync(
        DateTimeOffset now,
        int limit,
        CancellationToken cancellationToken) =>
        db.Reservations
            .Where(reservation => reservation.State == ReservationState.Reserved &&
                reservation.ExpiresAt <= now && reservation.ExpiryReportedAt == null)
            .OrderBy(reservation => reservation.ExpiresAt).ThenBy(reservation => reservation.Id)
            .Take(limit).ToListAsync(cancellationToken);

    public async Task SeedAsync(
        IEnumerable<StockSeedItem> items,
        DateTimeOffset now,
        CancellationToken cancellationToken)
    {
        foreach (var item in items.OrderBy(item => item.ProductId))
        {
            await db.Database.ExecuteSqlInterpolatedAsync($"""
                INSERT INTO "Stock" ("ProductId", "AvailableQty", "ReservedQty", "Version", "CreatedAt")
                VALUES ({item.ProductId}, {item.Quantity}, 0, 1, {now})
                ON CONFLICT ("ProductId") DO NOTHING
                """, cancellationToken);
        }
    }

    public void AddStock(Stock stock) => db.Stocks.Add(stock);
    public void AddAdjustment(StockAdjustment adjustment) => db.StockAdjustments.Add(adjustment);
    public void AddReservation(Reservation reservation) => db.Reservations.Add(reservation);
    public void AddCancellation(ReservationCancellation cancellation) => db.ReservationCancellations.Add(cancellation);
}
