using System.Diagnostics;
using CommerceMesh.Catalog.Application.Common;
using Microsoft.AspNetCore.Mvc;

namespace CommerceMesh.Catalog.Api.Controllers;

internal static class CatalogProblemExtensions
{
    public static ObjectResult CatalogProblem(this ControllerBase controller, CatalogError error)
    {
        var (status, code, title) = error switch
        {
            CatalogError.InvalidProduct => (400, "validation_error", "Product fields are invalid."),
            CatalogError.NotFound => (404, "not_found", "Product was not found."),
            CatalogError.DuplicateSku => (409, "conflict", "A product with this SKU already exists."),
            CatalogError.StaleVersion => (409, "conflict", "Product version no longer matches."),
            _ => throw new InvalidOperationException("An unexpected catalog error was returned.")
        };
        var problem = new ProblemDetails
        {
            Status = status,
            Title = title,
            Detail = title,
            Instance = controller.Request.Path
        };
        problem.Extensions["code"] = code;
        problem.Extensions["traceId"] = Activity.Current?.TraceId.ToString() ?? controller.HttpContext.TraceIdentifier;
        return new ObjectResult(problem)
        {
            StatusCode = status,
            ContentTypes = { "application/problem+json" }
        };
    }
}
