using CommerceMesh.Inventory.Application;

namespace CommerceMesh.Inventory.Infrastructure;

internal static class InventorySeeder
{
    public static async Task SeedAsync(IServiceProvider services)
    {
        if (!services.GetRequiredService<IHostEnvironment>().IsDevelopment())
            throw new InvalidOperationException("Inventory seed requires Development.");

        var inventory = services.GetRequiredService<IInventoryService>();
        var items = Enumerable.Range(1, 8)
            .Select(index => new StockSeedItem(Guid.Parse($"10000000-0000-0000-0000-{index:D12}"), 30)).ToArray();
        var result = await inventory.SeedAsync(new StockSeedRequest(items), CancellationToken.None);
        if (result.Status >= 400)
            throw new InvalidOperationException("Inventory seed failed.");
    }
}
