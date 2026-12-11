using System.ComponentModel.DataAnnotations;

namespace CommerceMesh.Catalog.Application.DTOs;

public sealed record PriceLookupRequest([Required, MinLength(1), MaxLength(20)] Guid[] ProductIds)
    : IValidatableObject
{
    public IEnumerable<ValidationResult> Validate(ValidationContext validationContext)
    {
        if (ProductIds.Contains(Guid.Empty) || ProductIds.Distinct().Count() != ProductIds.Length)
        {
            yield return new ValidationResult("Product IDs must be nonempty and unique.", [nameof(ProductIds)]);
        }
    }
}
