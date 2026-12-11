using CommerceMesh.Infrastructure;
using Yarp.ReverseProxy.Configuration;

namespace CommerceMesh.Gateway;

internal static class GatewayRoutes
{
    public static IReadOnlyList<RouteConfig> Create(bool development)
    {
        var routes = new List<RouteConfig>
        {
            Route("Orders", "/api/auth/register", ["POST"], rate: "Authentication"),
            Route("Orders", "/api/auth/login", ["POST"], rate: "Authentication"),
            Route("Catalog", "/api/catalog/products", ["GET"]),
            Route("Catalog", "/api/catalog/products/{id:guid}", ["GET"]),
            Route("Catalog", "/api/ops/catalog/products", ["GET", "POST"], "Operator"),
            Route("Catalog", "/api/ops/catalog/products/{id:guid}", ["PUT"], "Operator"),
            Route("Inventory", "/api/ops/inventory", ["GET"], "Operator"),
            Route("Inventory", "/api/ops/inventory/adjust", ["POST"], "Operator"),
            Route("Orders", "/api/orders", ["POST"], "Customer"),
            Route("Orders", "/api/orders/my", ["GET"], "Customer"),
            Route("Orders", "/api/orders/{id:guid}", ["GET"], "Customer"),
            Route("Orders", "/api/orders/{id:guid}/timeline", ["GET"], "Customer"),
            Route("Orders", "/api/ops/sagas", ["GET"], "Operator"),
            Route("Orders", "/api/ops/sagas/{id:guid}", ["GET"], "Operator"),
            Route("Orders", "/api/ops/sagas/{id:guid}/retry", ["POST"], "Operator"),
            Route("Orders", "/api/ops/events", ["GET"], "Operator")
        };
        if (development)
        {
            foreach (var service in new[] { "Catalog", "Orders", "Inventory", "Payment" })
                routes.Add(Route(service, $"/docs/{service.ToLowerInvariant()}/openapi.json", ["GET"], rewrite: "/openapi/v1.json"));
        }
        return routes;
    }

    private static RouteConfig Route(string service, string path, IReadOnlyList<string> methods,
        string policy = "anonymous", string? rate = null, string? rewrite = null)
    {
        var transforms = new List<IReadOnlyDictionary<string, string>>
        {
            new Dictionary<string, string> { ["RequestHeaderRemove"] = Platform.ServiceHeader }
        };
        if (rewrite is not null)
            transforms.Add(new Dictionary<string, string> { ["PathSet"] = rewrite });
        return new RouteConfig
        {
            RouteId = $"{service}:{path}", ClusterId = service, AuthorizationPolicy = policy, RateLimiterPolicy = rate,
            Match = new RouteMatch { Path = path, Methods = methods }, Transforms = transforms
        };
    }
}
