using System.ComponentModel.DataAnnotations;
using CommerceMesh.Catalog.Domain.Entities;

namespace CommerceMesh.Catalog.Application.DTOs;

public sealed record CreateProductRequest(
    [Required, StringLength(Product.SkuLength)] string Sku,
    [Required, StringLength(Product.NameLength)] string Name,
    [Required, StringLength(Product.DescriptionLength)] string Description,
    [Required, Range(typeof(long), "0", "9223372036854775807")] long? PriceMinor,
    bool IsActive = true);
