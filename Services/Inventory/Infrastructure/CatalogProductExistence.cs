using System.Net.Http.Json;
using System.Text.Json;
using CommerceMesh.Inventory.Application;

namespace CommerceMesh.Inventory.Infrastructure;

public sealed class CatalogProductExistence(IHttpClientFactory clients) : IProductExistence
{
    public async Task<ProductAvailability> CheckAsync(Guid productId, CancellationToken cancellationToken)
    {
        try
        {
            using var client = clients.CreateClient("Catalog");
            using var response = await client.PostAsJsonAsync(
                "/internal/catalog/prices", new { productIds = new[] { productId } }, cancellationToken);
            if (!response.IsSuccessStatusCode)
            {
                return ProductAvailability.Unavailable;
            }

            var prices = await response.Content.ReadFromJsonAsync<ProductPrice[]>(cancellationToken);
            if (prices is null)
            {
                return ProductAvailability.Unavailable;
            }

            return prices.Any(price => price.ProductId == productId)
                ? ProductAvailability.Found
                : ProductAvailability.Missing;
        }
        catch (OperationCanceledException) when (!cancellationToken.IsCancellationRequested)
        {
            return ProductAvailability.Unavailable;
        }
        catch (HttpRequestException)
        {
            return ProductAvailability.Unavailable;
        }
        catch (JsonException)
        {
            return ProductAvailability.Unavailable;
        }
    }

    private sealed record ProductPrice(Guid ProductId);
}
