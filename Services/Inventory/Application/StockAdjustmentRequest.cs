using System.ComponentModel.DataAnnotations;
using System.Text.Json.Serialization;

namespace CommerceMesh.Inventory.Application;

public sealed record StockAdjustmentRequest(
    Guid ProductId,
    int Delta,
    [Required, StringLength(500)] string Reason,
    [property: JsonRequired]
    [Range(typeof(long), "0", "9223372036854775807")] long ExpectedVersion);
