using CommerceMesh.Infrastructure;
using CommerceMesh.Orders.Persistence;
using CommerceMesh.Orders.Application;
using CommerceMesh.Orders.Infrastructure;
using Microsoft.EntityFrameworkCore;

var builder = WebApplication.CreateBuilder(Array.Empty<string>());
builder.AddPlatform("commercemesh-orders");
builder.Services.AddDbContext<OrdersDbContext>(options =>
    options.UseNpgsql(builder.Configuration.Required("ConnectionStrings:Database")));
builder.AddCatalogClient();
builder.Services.AddSingleton<LoginThrottle>();
builder.Services.AddScoped<IAccountService, AccountService>();
builder.Services.AddScoped<ICatalogPricing, CatalogPricing>();
builder.Services.AddScoped<ICheckoutService, CheckoutService>();
builder.Services.AddScoped<IOrderQueries, OrderQueries>();
builder.Services.AddScoped<SagaOrchestrator>();
builder.Services.AddScoped<IEnvelopeHandler>(services => services.GetRequiredService<SagaOrchestrator>());
builder.Services.AddScoped<ISagaOperator>(services => services.GetRequiredService<SagaOrchestrator>());
builder.Services.AddHostedService<SagaTimeoutWorker>();
builder.AddMessaging<OrdersDbContext>("orders");
var app = builder.Build();
if (await app.RunDatabaseCommandAsync<OrdersDbContext>(args, OperatorSeeder.SeedAsync))
    return;
app.UsePlatform();
await app.RunAsync();
