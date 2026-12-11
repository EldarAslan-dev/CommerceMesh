using System.ComponentModel.DataAnnotations;
using System.Security.Claims;
using CommerceMesh.Infrastructure;
using CommerceMesh.Inventory.Application;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace CommerceMesh.Inventory.Api;

[ApiController]
[Route("api/ops/inventory")]
[Authorize(Policy = "Operator")]
public sealed class InventoryController(IInventoryService inventory) : ControllerBase
{
    [HttpGet]
    public async Task<ActionResult<StockPage>> GetAsync(
        [FromQuery, Range(1, int.MaxValue)] int page = 1,
        [FromQuery, Range(1, 100)] int pageSize = 20,
        CancellationToken cancellationToken = default) =>
        Ok(await inventory.ListAsync(page, pageSize, cancellationToken));

    [HttpPost("adjust")]
    public async Task<ActionResult<StockResponse>> AdjustAsync(
        StockAdjustmentRequest request, CancellationToken cancellationToken)
    {
        var identity = User.FindFirstValue("sub") ?? User.FindFirstValue(ClaimTypes.NameIdentifier);
        if (!Guid.TryParse(identity, out var operatorId) || operatorId == Guid.Empty)
        {
            return Forbid();
        }

        var result = await inventory.AdjustAsync(request, operatorId, cancellationToken);
        if (result.Status == StatusCodes.Status200OK)
        {
            return Ok(result.Value);
        }

        var extensions = new Dictionary<string, object?>
        {
            ["code"] = result.Code,
            ["traceId"] = Platform.TraceId(HttpContext)
        };
        if (result.CurrentVersion is long version)
        {
            extensions["currentVersion"] = version;
        }

        return Problem(
            statusCode: result.Status,
            title: "Stock adjustment could not be completed",
            detail: result.Detail,
            instance: Request.Path,
            extensions: extensions);
    }
}
