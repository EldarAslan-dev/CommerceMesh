using System.ComponentModel.DataAnnotations;
using CommerceMesh.Infrastructure;
using CommerceMesh.Orders.Application;
using CommerceMesh.Orders.Domain;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace CommerceMesh.Orders.Api;

[Authorize(Policy = "Operator")]
[ApiController]
[Route("api/ops")]
public sealed class SagasController(IOrderQueries queries, ISagaOperator sagaOperator) : ControllerBase
{
    [HttpGet("sagas")]
    public async Task<ActionResult<PageResponse<SagaSummary>>> Sagas(
        [FromQuery] string? state, [Range(1, 100000)] int page = 1, [Range(1, 100)] int pageSize = 20,
        CancellationToken ct = default)
    {
        if (!QueryValues.TryEnum<SagaStep>(state, out var filter))
            return this.Problem(new Failure(400, "Unsupported saga step."));
        return Ok(await queries.SagasAsync(filter, page, pageSize, ct));
    }

    [HttpGet("sagas/{id:guid}")]
    public async Task<ActionResult<SagaSummary>> Saga(Guid id, CancellationToken ct) =>
        await queries.SagaAsync(id, ct) is { } saga
            ? Ok(saga) : this.Problem(new Failure(404, "Saga not found."));

    [HttpPost("sagas/{id:guid}/retry")]
    public async Task<IActionResult> Retry(Guid id, SagaRetryRequest request, CancellationToken ct)
    {
        var result = await sagaOperator.RetryAsync(id, request.ExpectedVersion, request.Reason, ct);
        return result.Error is { } error ? this.Problem(error) :
            Accepted($"/api/ops/sagas/{id}", new { orderId = id, version = result.Value });
    }

    [HttpGet("events")]
    public async Task<ActionResult<PageResponse<TimelineEntry>>> Events(
        [FromQuery] Guid? orderId, [Range(1, 100000)] int page = 1, [Range(1, 100)] int pageSize = 20,
        CancellationToken ct = default) =>
        Ok(await queries.EventsAsync(orderId, page, pageSize, ct));
}
