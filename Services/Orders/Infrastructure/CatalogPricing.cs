using System.Text.Json;
using CommerceMesh.Contracts;
using CommerceMesh.Orders.Application;

namespace CommerceMesh.Orders.Infrastructure;

internal sealed class CatalogPricing(IHttpClientFactory clients) : ICatalogPricing
{
    public async Task<IReadOnlyList<CatalogPrice>?> GetPricesAsync(IReadOnlyList<StockItem> lines, CancellationToken ct)
    {
        using var client = clients.CreateClient("Catalog");
        try
        {
            using var response = await client.PostAsJsonAsync("/internal/catalog/prices",
                new { productIds = lines.Select(line => line.ProductId) }, ct);
            return response.IsSuccessStatusCode ? await response.Content.ReadFromJsonAsync<CatalogPrice[]>(ct) : null;
        }
        catch (HttpRequestException)
        {
            return null;
        }
        catch (JsonException)
        {
            return null;
        }
        catch (OperationCanceledException) when (!ct.IsCancellationRequested)
        {
            return null;
        }
    }
}
