using System.ComponentModel.DataAnnotations;
using System.Security.Claims;
using CommerceMesh.Infrastructure;
using CommerceMesh.Orders.Application;
using CommerceMesh.Orders.Domain;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace CommerceMesh.Orders.Api;

[Authorize(Policy = "Customer")]
[ApiController]
[Route("api/orders")]
public sealed class OrdersController(ICheckoutService checkout, IOrderQueries queries) : ControllerBase
{
    private Guid CustomerId => Guid.TryParse(User.FindFirstValue("sub"), out var id) ? id : Guid.Empty;

    [HttpPost]
    public async Task<ActionResult<CheckoutResponse>> Create(CheckoutRequest request, CancellationToken ct)
    {
        var key = Request.Headers["Idempotency-Key"];
        var result = await checkout.CreateAsync(CustomerId, key.Count == 1 ? key.ToString() : string.Empty, request, ct);
        if (result.Error is { } error)
            return this.Problem(error);
        return Accepted($"/api/orders/{result.Value?.Id}", result.Value);
    }

    [HttpGet("my")]
    public async Task<ActionResult<PageResponse<OrderSummary>>> List(
        [FromQuery] string? status, [Range(1, 100000)] int page = 1, [Range(1, 100)] int pageSize = 20,
        CancellationToken ct = default)
    {
        if (!QueryValues.TryEnum<OrderStatus>(status, out var filter))
            return this.Problem(new Failure(400, "Unsupported order status."));
        return Ok(await queries.ListAsync(CustomerId, filter, page, pageSize, ct));
    }

    [HttpGet("{id:guid}")]
    public async Task<ActionResult<OrderDetails>> Get(Guid id, CancellationToken ct) =>
        await queries.FindAsync(CustomerId, id, ct) is { } order
            ? Ok(order) : this.Problem(new Failure(404, "Order not found."));

    [HttpGet("{id:guid}/timeline")]
    public async Task<ActionResult<PageResponse<TimelineEntry>>> Timeline(Guid id,
        [Range(1, 100000)] int page = 1, [Range(1, 100)] int pageSize = 20, CancellationToken ct = default) =>
        await queries.TimelineAsync(CustomerId, id, page, pageSize, ct) is { } entries
            ? Ok(entries) : this.Problem(new Failure(404, "Order not found."));
}
