using CommerceMesh.Infrastructure;
using CommerceMesh.PaymentSandbox.Persistence;
using CommerceMesh.PaymentSandbox.Application;
using Microsoft.EntityFrameworkCore;

var builder = WebApplication.CreateBuilder(Array.Empty<string>());
builder.AddPlatform("commercemesh-payment");
builder.Services.AddDbContext<PaymentDbContext>(options =>
    options.UseNpgsql(builder.Configuration.Required("ConnectionStrings:Database")));
builder.Services.AddScoped<IPaymentRepository, PaymentRepository>();
builder.Services.AddScoped<IEnvelopeHandler, PaymentService>();
builder.AddMessaging<PaymentDbContext>("payment");
var app = builder.Build();
if (await app.RunDatabaseCommandAsync<PaymentDbContext>(args))
    return;
app.UsePlatform();
await app.RunAsync();
