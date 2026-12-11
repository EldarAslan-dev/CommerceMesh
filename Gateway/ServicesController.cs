using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace CommerceMesh.Gateway;

[ApiController]
[Authorize(Policy = "Operator")]
[Route("api/ops/services")]
public sealed class ServicesController(ServiceDirectory services, IHttpClientFactory clients) : ControllerBase
{
    [HttpGet]
    public async Task<ActionResult<IReadOnlyList<ServiceHealthResponse>>> Get(CancellationToken ct)
    {
        using var client = clients.CreateClient("ServiceHealth");
        return Ok(await services.CheckAsync(client, ct));
    }
}
