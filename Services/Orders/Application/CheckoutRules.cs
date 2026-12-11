using System.Security.Cryptography;
using System.Text.Json;
using CommerceMesh.Contracts;

namespace CommerceMesh.Orders.Application;

public static class CheckoutRules
{
    public const int MaxLines = 20;
    public const int MaxQuantity = 99;

    public static bool IsIdempotencyKeyValid(string key) =>
        key.Length is > 0 and <= 100 && key.All(character => character is >= '!' and <= '~');

    public static StockItem[]? Normalize(CheckoutRequest request)
    {
        if (request.SandboxPaymentScenario is null || !Enum.IsDefined(request.SandboxPaymentScenario.Value) ||
            request.Lines is not { Count: > 0 and <= MaxLines } lines ||
            lines.Any(line => line is null || line.ProductId == Guid.Empty || line.Quantity is < 1 or > MaxQuantity))
            return null;

        var normalized = lines.OfType<CheckoutLine>().GroupBy(line => line.ProductId)
            .Select(group => new StockItem(group.Key, group.Sum(line => line.Quantity)))
            .OrderBy(line => line.ProductId).ToArray();
        return normalized.Any(line => line.Quantity > MaxQuantity) ? null : normalized;
    }

    public static string Hash(StockItem[] lines, PaymentScenario scenario) =>
        Convert.ToHexString(SHA256.HashData(JsonSerializer.SerializeToUtf8Bytes(new { lines, scenario }, EventEnvelope.Json)));
}
