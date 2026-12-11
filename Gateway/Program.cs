using CommerceMesh.Gateway;
using CommerceMesh.Infrastructure;
using Yarp.ReverseProxy.Configuration;

var builder = WebApplication.CreateBuilder(Array.Empty<string>());
builder.AddPlatform("commercemesh-gateway");
var destinations = new[] { "Catalog", "Orders", "Inventory", "Payment" }
    .ToDictionary(name => name, name => PrivateClients.ServiceAddress(builder.Configuration, name), StringComparer.Ordinal);
builder.Services.AddSingleton(new ServiceDirectory(destinations));
builder.Services.AddHttpClient("ServiceHealth", client => client.Timeout = TimeSpan.FromSeconds(2))
    .ConfigurePrimaryHttpMessageHandler(() => new HttpClientHandler { AllowAutoRedirect = false });
builder.Services.AddHealthChecks().AddCheck<DownstreamHealth>("downstream_services", tags: ["ready"]);
var clusters = destinations.Select(service => new ClusterConfig
{
    ClusterId = service.Key,
    Destinations = new Dictionary<string, DestinationConfig> { ["primary"] = new() { Address = service.Value.AbsoluteUri } },
    HttpRequest = new Yarp.ReverseProxy.Forwarder.ForwarderRequestConfig { ActivityTimeout = TimeSpan.FromSeconds(10) }
}).ToArray();
builder.Services.AddReverseProxy().LoadFromMemory(GatewayRoutes.Create(builder.Environment.IsDevelopment()), clusters);
var app = builder.Build();
app.UsePlatform(publicIngress: true);
app.MapReverseProxy();
await app.RunAsync();
