using CommerceMesh.Inventory.Domain;
using CommerceMesh.Inventory.Persistence;
using Microsoft.EntityFrameworkCore;
using Npgsql;

namespace CommerceMesh.Inventory.Application;

public sealed class InventoryService(
    InventoryDbContext db,
    IInventoryRepository repository,
    IProductExistence products,
    TimeProvider clock) : IInventoryService
{
    public Task<StockPage> ListAsync(int page, int pageSize, CancellationToken cancellationToken) =>
        repository.ListStockAsync(page, pageSize, cancellationToken);

    public async Task<InventoryResult<StockResponse>> AdjustAsync(
        StockAdjustmentRequest request, Guid operatorId, CancellationToken cancellationToken)
    {
        if (request.ProductId == Guid.Empty || request.Delta == 0 || request.ExpectedVersion < 0 ||
            string.IsNullOrWhiteSpace(request.Reason) || request.Reason.Length > 500)
        {
            return InventoryResult<StockResponse>.Failure(
                StatusCodes.Status400BadRequest, "validation_error", "Provide a product, nonzero delta, reason and version.");
        }

        var now = clock.GetUtcNow();
        var stock = await repository.FindStockAsync(request.ProductId, cancellationToken);
        if (stock is null)
        {
            if (request.ExpectedVersion != 0)
            {
                return InventoryResult<StockResponse>.Failure(
                    StatusCodes.Status404NotFound, "not_found", "Stock was not found.");
            }

            if (request.Delta < 0)
            {
                return InvalidQuantity();
            }

            var availability = await products.CheckAsync(request.ProductId, cancellationToken);
            if (availability == ProductAvailability.Unavailable)
            {
                return InventoryResult<StockResponse>.Failure(
                    StatusCodes.Status503ServiceUnavailable, "unavailable", "Catalog is unavailable.");
            }

            if (availability == ProductAvailability.Missing)
            {
                return InventoryResult<StockResponse>.Failure(
                    StatusCodes.Status404NotFound, "not_found", "Active product was not found.");
            }

            stock = new Stock { ProductId = request.ProductId, AvailableQty = request.Delta, CreatedAt = now };
            repository.AddStock(stock);
        }
        else
        {
            if (stock.Version != request.ExpectedVersion)
            {
                return VersionConflict(stock.Version);
            }

            if (request.Delta < -stock.AvailableQty || request.Delta > long.MaxValue - stock.AvailableQty - stock.ReservedQty)
            {
                return InvalidQuantity();
            }

            stock.Adjust(request.Delta, now);
        }

        repository.AddAdjustment(new StockAdjustment
        {
            ProductId = stock.ProductId,
            OperatorId = operatorId,
            Delta = request.Delta,
            Reason = request.Reason.Trim(),
            StockVersion = stock.Version,
            CreatedAt = now
        });

        try
        {
            await db.SaveChangesAsync(cancellationToken);
        }
        catch (DbUpdateConcurrencyException)
        {
            return await ReadVersionConflictAsync(request.ProductId, cancellationToken);
        }
        catch (DbUpdateException exception) when (exception.InnerException is PostgresException
        {
            SqlState: PostgresErrorCodes.UniqueViolation,
            ConstraintName: "PK_Stock" or "IX_StockAdjustments_ProductId_StockVersion"
        })
        {
            return await ReadVersionConflictAsync(request.ProductId, cancellationToken);
        }

        return InventoryResult<StockResponse>.Success(
            new StockResponse(stock.ProductId, stock.AvailableQty, stock.ReservedQty, stock.Version));
    }

    public async Task<InventoryResult<int>> SeedAsync(StockSeedRequest request, CancellationToken cancellationToken)
    {
        if (request.Items is not { Length: >= 1 and <= 100 } ||
            request.Items.Any(item => item is null || item.ProductId == Guid.Empty || item.Quantity < 0) ||
            request.Items.Select(item => item.ProductId).Distinct().Count() != request.Items.Length)
        {
            return InventoryResult<int>.Failure(
                StatusCodes.Status400BadRequest, "validation_error", "Provide between 1 and 100 distinct stock items.");
        }

        await using var transaction = await db.Database.BeginTransactionAsync(cancellationToken);
        await repository.SeedAsync(request.Items, clock.GetUtcNow(), cancellationToken);
        await transaction.CommitAsync(cancellationToken);
        return InventoryResult<int>.Success(request.Items.Length);
    }

    private async Task<InventoryResult<StockResponse>> ReadVersionConflictAsync(
        Guid productId, CancellationToken cancellationToken)
    {
        db.ChangeTracker.Clear();
        var current = await repository.FindStockAsync(productId, cancellationToken);
        return VersionConflict(current?.Version);
    }

    private static InventoryResult<StockResponse> VersionConflict(long? currentVersion) =>
        InventoryResult<StockResponse>.Failure(
            StatusCodes.Status409Conflict, "conflict", "The stock version has changed.", currentVersion);

    private static InventoryResult<StockResponse> InvalidQuantity() =>
        InventoryResult<StockResponse>.Failure(
            StatusCodes.Status422UnprocessableEntity, "business_rule_violation",
            "The adjustment would place available stock outside the supported range.");
}
