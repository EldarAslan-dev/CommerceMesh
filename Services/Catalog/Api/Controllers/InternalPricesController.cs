using CommerceMesh.Catalog.Application.DTOs;
using CommerceMesh.Catalog.Application.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace CommerceMesh.Catalog.Api.Controllers;

[ApiController]
[Authorize(Policy = "Internal")]
[Route("internal/catalog/prices")]
public sealed class InternalPricesController(ICatalogService catalog) : ControllerBase
{
    [HttpPost]
    public async Task<ActionResult<IReadOnlyList<ProductPriceResponse>>> GetPricesAsync(PriceLookupRequest request,
        CancellationToken cancellationToken) =>
        Ok(await catalog.GetPricesAsync(request, cancellationToken));
}
