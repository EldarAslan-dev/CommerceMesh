using CommerceMesh.Catalog.Domain.Common;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace CommerceMesh.Catalog.Domain.Entities;

public sealed class Product : BaseEntity
{
    public const string DefaultCurrency = "AZN";
    public const int SkuLength = 200;
    public const int NameLength = 200;
    public const int DescriptionLength = 2000;

    private Product()
    {
    }

    public Product(Guid id, string sku, string name, string description, long priceMinor, bool isActive,
        DateTimeOffset createdAt)
    {
        Id = id;
        Sku = sku;
        Name = name;
        Description = description;
        PriceMinor = priceMinor;
        IsActive = isActive;
        CreatedAt = createdAt;
    }

    public string Sku { get; private set; } = string.Empty;
    public string Name { get; private set; } = string.Empty;
    public string Description { get; private set; } = string.Empty;
    public long PriceMinor { get; private set; }
    public string Currency { get; private set; } = DefaultCurrency;
    public bool IsActive { get; private set; }
    public long Version { get; private set; } = 1;

    public void Update(string sku, string name, string description, long priceMinor, bool isActive,
        DateTimeOffset updatedAt)
    {
        Sku = sku;
        Name = name;
        Description = description;
        PriceMinor = priceMinor;
        IsActive = isActive;
        UpdatedAt = updatedAt;
        Version = checked(Version + 1);
    }
}

internal sealed class ProductConfiguration : IEntityTypeConfiguration<Product>
{
    public const string SkuConstraint = "ux_catalog_products_sku";

    public void Configure(EntityTypeBuilder<Product> builder)
    {
        builder.ToTable("Products", table =>
        {
            table.HasCheckConstraint("ck_catalog_products_price", """ "PriceMinor" >= 0 """);
            table.HasCheckConstraint("ck_catalog_products_currency", """ "Currency" = 'AZN' """);
            table.HasCheckConstraint("ck_catalog_products_version", """ "Version" > 0 """);
        });
        builder.HasKey(product => product.Id);
        builder.Property(product => product.Id).ValueGeneratedNever();
        builder.Property(product => product.Sku).HasMaxLength(Product.SkuLength).IsRequired();
        builder.Property(product => product.Name).HasMaxLength(Product.NameLength).IsRequired();
        builder.Property(product => product.Description).HasMaxLength(Product.DescriptionLength).IsRequired();
        builder.Property(product => product.Currency).HasMaxLength(3).IsRequired();
        builder.Property(product => product.Version).IsConcurrencyToken();
        builder.HasIndex(product => product.Sku).IsUnique().HasDatabaseName(SkuConstraint);
        builder.HasIndex(product => new { product.CreatedAt, product.Id }).IsDescending(true, false);
        builder.HasIndex(product => new { product.IsActive, product.CreatedAt, product.Id })
            .IsDescending(false, true, false);
    }
}
