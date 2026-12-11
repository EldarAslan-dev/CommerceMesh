using CommerceMesh.Catalog.Application.DTOs;
using CommerceMesh.Catalog.Application.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace CommerceMesh.Catalog.Api.Controllers;

[ApiController]
[AllowAnonymous]
[Route("api/catalog/products")]
public sealed class CatalogProductsController(ICatalogService catalog) : ControllerBase
{
    [HttpGet]
    public async Task<ActionResult<PageResponse<ProductResponse>>> ListAsync([FromQuery] ProductQuery query,
        CancellationToken cancellationToken) =>
        Ok(await catalog.ListPublicAsync(query, cancellationToken));

    [HttpGet("{id:guid}")]
    public async Task<ActionResult<ProductResponse>> GetAsync(Guid id, CancellationToken cancellationToken)
    {
        var result = await catalog.FindPublicAsync(id, cancellationToken);
        return result.Value is { } product ? Ok(product) : this.CatalogProblem(result.Error);
    }
}
