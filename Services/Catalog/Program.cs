using CommerceMesh.Infrastructure;
using CommerceMesh.Catalog.Persistence;
using CommerceMesh.Catalog.Application.Services;
using CommerceMesh.Catalog.Persistence.Repositories;
using CommerceMesh.Catalog.Persistence.Seed;
using Microsoft.EntityFrameworkCore;

var builder = WebApplication.CreateBuilder(Array.Empty<string>());
builder.AddPlatform("commercemesh-catalog", internalRoutes: true);
builder.Services.AddDbContext<CatalogDbContext>(options =>
    options.UseNpgsql(builder.Configuration.Required("ConnectionStrings:Database")));
builder.Services.AddScoped<ICatalogRepository, CatalogRepository>();
builder.Services.AddScoped<ICatalogService, CatalogService>();
builder.Services.AddHealthChecks().AddCheck<DatabaseHealth<CatalogDbContext>>("database", tags: ["ready"]);
var app = builder.Build();
if (args.Contains("--migrate") || args.Contains("--seed"))
{
    await using var scope = app.Services.CreateAsyncScope();
    var db = scope.ServiceProvider.GetRequiredService<CatalogDbContext>();
    if (args.Contains("--migrate"))
        await db.Database.MigrateAsync();
    if (args.Contains("--seed"))
        await CatalogSeeder.SeedAsync(db, CancellationToken.None);
    return;
}
app.UsePlatform();
await app.RunAsync();
