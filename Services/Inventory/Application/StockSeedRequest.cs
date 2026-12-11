using System.ComponentModel.DataAnnotations;

namespace CommerceMesh.Inventory.Application;

public sealed record StockSeedRequest([Required, MinLength(1), MaxLength(100)] StockSeedItem[] Items);
