using System.ComponentModel.DataAnnotations;

namespace CommerceMesh.Inventory.Application;

public sealed record StockSeedItem(
    Guid ProductId,
    [Range(0, int.MaxValue)] int Quantity);
