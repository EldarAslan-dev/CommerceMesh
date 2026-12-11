using System.ComponentModel.DataAnnotations;
using CommerceMesh.Catalog.Domain.Entities;

namespace CommerceMesh.Catalog.Application.DTOs;

public sealed record UpdateProductRequest(
    [Required, StringLength(Product.SkuLength)] string Sku,
    [Required, StringLength(Product.NameLength)] string Name,
    [Required, StringLength(Product.DescriptionLength)] string Description,
    [Required, Range(typeof(long), "0", "9223372036854775807")] long? PriceMinor,
    [Required] bool? IsActive,
    [Required, Range(typeof(long), "1", "9223372036854775807")] long? Version);
