using CommerceMesh.Catalog.Application.DTOs;
using CommerceMesh.Catalog.Application.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace CommerceMesh.Catalog.Api.Controllers;

[ApiController]
[Authorize(Policy = "Operator")]
[Route("api/ops/catalog/products")]
public sealed class OperatorProductsController(ICatalogService catalog) : ControllerBase
{
    [HttpGet]
    public async Task<ActionResult<PageResponse<OperatorProductResponse>>> ListAsync([FromQuery] ProductQuery query,
        CancellationToken cancellationToken) =>
        Ok(await catalog.ListOperatorAsync(query, cancellationToken));

    [HttpPost]
    public async Task<ActionResult<OperatorProductResponse>> CreateAsync(CreateProductRequest request,
        CancellationToken cancellationToken)
    {
        var result = await catalog.CreateAsync(request, cancellationToken);
        return result.Value is { } product
            ? Created($"/api/catalog/products/{product.Id:D}", product)
            : this.CatalogProblem(result.Error);
    }

    [HttpPut("{id:guid}")]
    public async Task<ActionResult<OperatorProductResponse>> UpdateAsync(Guid id, UpdateProductRequest request,
        CancellationToken cancellationToken)
    {
        var result = await catalog.UpdateAsync(id, request, cancellationToken);
        return result.Value is { } product ? Ok(product) : this.CatalogProblem(result.Error);
    }
}
