using CommerceMesh.Catalog.Domain.Entities;
using Microsoft.EntityFrameworkCore;

namespace CommerceMesh.Catalog.Persistence.Seed;

public static class CatalogSeeder
{
    private static readonly (Guid Id, string Sku, string Name, string Description, long PriceMinor)[] Products =
    [
        (new("10000000-0000-0000-0000-000000000001"), "MESH-001", "Desk lamp", "Adjustable lamp for a home desk.", 3990),
        (new("10000000-0000-0000-0000-000000000002"), "MESH-002", "Paper notebook", "A5 notebook with ruled pages.", 690),
        (new("10000000-0000-0000-0000-000000000003"), "MESH-003", "Ceramic mug", "Glazed mug with a rounded handle.", 1290),
        (new("10000000-0000-0000-0000-000000000004"), "MESH-004", "Canvas tote", "Reusable bag with a reinforced base.", 1590),
        (new("10000000-0000-0000-0000-000000000005"), "MESH-005", "USB-C cable", "Braided USB-C to USB-C cable.", 1390),
        (new("10000000-0000-0000-0000-000000000006"), "MESH-006", "Laptop stand", "Foldable stand with rubber feet.", 4990),
        (new("10000000-0000-0000-0000-000000000007"), "MESH-007", "Felt desk mat", "Soft surface for a keyboard and mouse.", 2490),
        (new("10000000-0000-0000-0000-000000000008"), "MESH-008", "Water bottle", "Reusable stainless steel bottle.", 2790)
    ];

    public static async Task SeedAsync(CatalogDbContext db, CancellationToken cancellationToken)
    {
        var now = DateTimeOffset.UtcNow;
        await using var transaction = await db.Database.BeginTransactionAsync(cancellationToken);
        foreach (var product in Products)
        {
            await db.Database.ExecuteSqlInterpolatedAsync($"""
                INSERT INTO "Products" ("Id", "Sku", "Name", "Description", "PriceMinor", "Currency", "IsActive",
                    "Version", "CreatedAt")
                VALUES ({product.Id}, {product.Sku}, {product.Name}, {product.Description}, {product.PriceMinor},
                    {Product.DefaultCurrency}, TRUE, 1, {now})
                ON CONFLICT ("Id") DO NOTHING
                """, cancellationToken);
        }

        await transaction.CommitAsync(cancellationToken);
    }
}
