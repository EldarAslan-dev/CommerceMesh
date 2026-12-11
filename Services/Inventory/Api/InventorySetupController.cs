using CommerceMesh.Infrastructure;
using CommerceMesh.Inventory.Application;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace CommerceMesh.Inventory.Api;

[ApiController]
[Route("internal/inventory")]
[Authorize(Policy = "Internal")]
public sealed class InventorySetupController(IInventoryService inventory) : ControllerBase
{
    [HttpPost("seed")]
    public async Task<IActionResult> SeedAsync(StockSeedRequest request, CancellationToken cancellationToken)
    {
        var result = await inventory.SeedAsync(request, cancellationToken);
        if (result.Status == StatusCodes.Status200OK)
        {
            return NoContent();
        }

        return Problem(
            statusCode: result.Status,
            title: "Inventory setup could not be completed",
            detail: result.Detail,
            instance: Request.Path,
            extensions: new Dictionary<string, object?>
            {
                ["code"] = result.Code,
                ["traceId"] = Platform.TraceId(HttpContext)
            });
    }
}
