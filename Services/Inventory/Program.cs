using CommerceMesh.Infrastructure;
using CommerceMesh.Inventory.Persistence;
using CommerceMesh.Inventory.Application;
using CommerceMesh.Inventory.Infrastructure;
using Microsoft.EntityFrameworkCore;

var builder = WebApplication.CreateBuilder(Array.Empty<string>());
builder.AddPlatform("commercemesh-inventory", internalRoutes: true);
builder.Services.AddDbContext<InventoryDbContext>(options =>
    options.UseNpgsql(builder.Configuration.Required("ConnectionStrings:Database")));
builder.AddCatalogClient();
builder.Services.AddScoped<IInventoryRepository, InventoryRepository>();
builder.Services.AddScoped<IInventoryService, InventoryService>();
builder.Services.AddScoped<IProductExistence, CatalogProductExistence>();
builder.Services.AddScoped<ReservationService>();
builder.Services.AddScoped<IEnvelopeHandler>(services => services.GetRequiredService<ReservationService>());
builder.Services.AddHostedService<ReservationExpiryWorker>();
builder.AddMessaging<InventoryDbContext>("inventory");
var app = builder.Build();
if (await app.RunDatabaseCommandAsync<InventoryDbContext>(args, InventorySeeder.SeedAsync))
    return;
app.UsePlatform();
await app.RunAsync();
