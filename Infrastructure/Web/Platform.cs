using System.Diagnostics;
using System.Security.Claims;
using System.Text;
using System.Text.Json.Serialization;
using System.Threading.RateLimiting;
using Microsoft.AspNetCore.Authentication.JwtBearer;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Diagnostics;
using Microsoft.AspNetCore.Diagnostics.HealthChecks;
using Microsoft.AspNetCore.Mvc;
using Microsoft.Extensions.Diagnostics.HealthChecks;
using Microsoft.IdentityModel.Tokens;
using OpenTelemetry.Resources;
using OpenTelemetry.Trace;
using Scalar.AspNetCore;

namespace CommerceMesh.Infrastructure;

internal static class Platform
{
    public const string ServiceHeader = "X-CommerceMesh-Service";
    public const string ActivityName = "CommerceMesh.Messaging";
    public static readonly ActivitySource Activities = new(ActivityName);

    public static string Required(this IConfiguration configuration, string key) =>
        configuration[key] is { Length: > 0 } value ? value :
            throw new InvalidOperationException($"Missing configuration key {key}.");

    public static byte[] Secret(this IConfiguration configuration, string key)
    {
        var bytes = Encoding.UTF8.GetBytes(configuration.Required(key));
        return bytes.Length >= 32 ? bytes : throw new InvalidOperationException($"{key} requires at least 32 bytes.");
    }

    public static void AddPlatform(this WebApplicationBuilder builder, string service, bool internalRoutes = false)
    {
        var services = builder.Services;
        var config = builder.Configuration;
        services.AddSingleton(TimeProvider.System);
        services.AddControllers(options => options.MaxModelValidationErrors = 20)
            .AddJsonOptions(options => options.JsonSerializerOptions.Converters.Add(new JsonStringEnumConverter(null, false)));
        services.Configure<ApiBehaviorOptions>(options => options.InvalidModelStateResponseFactory = context =>
        {
            var details = new ValidationProblemDetails(context.ModelState)
            {
                Status = 400,
                Instance = context.HttpContext.Request.Path,
                Title = "Request validation failed"
            };
            details.Extensions["code"] = "validation_error";
            details.Extensions["traceId"] = TraceId(context.HttpContext);
            return new BadRequestObjectResult(details) { ContentTypes = { "application/problem+json" } };
        });
        services.AddOpenApi();
        services.AddProblemDetails(options => options.CustomizeProblemDetails = context =>
        {
            context.ProblemDetails.Instance ??= context.HttpContext.Request.Path;
            context.ProblemDetails.Extensions.TryAdd("traceId", TraceId(context.HttpContext));
            context.ProblemDetails.Extensions.TryAdd("code", Code(context.ProblemDetails.Status ?? 500));
        });
        services.AddExceptionHandler<PlatformExceptionHandler>();
        services.AddHealthChecks();
        var tokenParameters = new TokenValidationParameters
        {
            ValidateIssuer = true,
            ValidIssuer = config.Required("Jwt:Issuer"),
            ValidateAudience = true,
            ValidAudience = config.Required("Jwt:Audience"),
            ValidateLifetime = true,
            ValidateIssuerSigningKey = true,
            IssuerSigningKey = new SymmetricSecurityKey(config.Secret("Jwt:Key")),
            ValidAlgorithms = [SecurityAlgorithms.HmacSha256],
            NameClaimType = "sub",
            RoleClaimType = "role",
            ClockSkew = TimeSpan.FromSeconds(30)
        };
        var auth = services.AddAuthentication(JwtBearerDefaults.AuthenticationScheme)
            .AddJwtBearer(options =>
            {
                options.MapInboundClaims = false;
                options.TokenValidationParameters = tokenParameters;
                options.Events = new JwtBearerEvents
                {
                    OnTokenValidated = context =>
                    {
                        if (!Guid.TryParse(context.Principal?.FindFirstValue("sub"), out var id) ||
                            id == Guid.Empty || context.Principal?.FindFirstValue("role") is not ("Customer" or "Operator"))
                            context.Fail("Invalid account claims.");
                        return Task.CompletedTask;
                    }
                };
            });
        if (internalRoutes)
        {
            config.Secret("Internal:Key");
            auth.AddScheme<Microsoft.AspNetCore.Authentication.AuthenticationSchemeOptions, InternalAuthenticationHandler>(
                "Internal", _ => { });
        }
        services.AddAuthorizationBuilder()
            .AddPolicy("Customer", policy => policy.RequireRole("Customer"))
            .AddPolicy("Operator", policy => policy.RequireRole("Operator"))
            .AddPolicy("Internal", policy => policy.AddAuthenticationSchemes("Internal").RequireAuthenticatedUser());
        var origins = config.GetSection("Cors:Origins").Get<string[]>() ?? [];
        services.AddCors(options => options.AddDefaultPolicy(policy =>
        {
            if (origins.Length > 0)
                policy.WithOrigins(origins).AllowAnyHeader().AllowAnyMethod();
        }));
        services.AddRateLimiter(options =>
        {
            options.RejectionStatusCode = 429;
            options.GlobalLimiter = PartitionedRateLimiter.Create<HttpContext, string>(http =>
                RateLimitPartition.GetFixedWindowLimiter(
                    http.User.FindFirstValue("sub") ?? http.Connection.RemoteIpAddress?.ToString() ?? "unknown",
                    _ => new FixedWindowRateLimiterOptions { PermitLimit = 240, Window = TimeSpan.FromMinutes(1) }));
            options.AddPolicy("Authentication", http => RateLimitPartition.GetFixedWindowLimiter(
                http.Connection.RemoteIpAddress?.ToString() ?? "unknown",
                _ => new FixedWindowRateLimiterOptions { PermitLimit = 30, Window = TimeSpan.FromMinutes(1) }));
        });
        services.AddOpenTelemetry().ConfigureResource(resource => resource.AddService(service))
            .WithTracing(tracing =>
            {
                tracing.AddAspNetCoreInstrumentation().AddHttpClientInstrumentation().AddSource(ActivityName);
                if (!string.IsNullOrWhiteSpace(config["OTEL_EXPORTER_OTLP_ENDPOINT"]))
                    tracing.AddOtlpExporter();
            });
    }

    public static void UsePlatform(this WebApplication app, bool publicIngress = false)
    {
        app.UseExceptionHandler();
        app.UseStatusCodePages();
        if ((publicIngress && app.Environment.IsProduction()) || app.Configuration.GetValue<bool>("Http:RequireHttps"))
        {
            app.UseHsts();
            app.Use(async (context, next) =>
            {
                if (context.Request.IsHttps)
                    await next(context);
                else
                {
                    context.Response.StatusCode = StatusCodes.Status400BadRequest;
                    await context.Response.WriteAsJsonAsync(new ProblemDetails
                    {
                        Status = 400, Title = "HTTPS is required", Instance = context.Request.Path,
                        Extensions = { ["code"] = "https_required", ["traceId"] = TraceId(context) }
                    }, options: null, contentType: "application/problem+json", cancellationToken: context.RequestAborted);
                }
            });
        }
        app.UseRouting();
        app.UseCors();
        app.UseAuthentication();
        app.UseRateLimiter();
        app.UseAuthorization();
        app.MapControllers();
        app.MapHealthChecks("/health/live", new HealthCheckOptions { Predicate = _ => false });
        app.MapHealthChecks("/health/ready", new HealthCheckOptions { Predicate = entry => entry.Tags.Contains("ready") });
        if (app.Environment.IsDevelopment())
        {
            app.MapOpenApi();
            app.MapScalarApiReference();
        }
    }

    public static string TraceId(HttpContext http) => Activity.Current?.TraceId.ToString() ?? http.TraceIdentifier;

    public static string Code(int status) => status switch
    {
        400 => "validation_error", 401 => "invalid_credentials", 403 => "forbidden",
        404 => "not_found", 409 => "conflict", 422 => "business_rule_violation",
        429 => "rate_limited", 503 => "unavailable", _ => "unexpected_error"
    };

    public static ObjectResult Problem(this ControllerBase controller, Failure error)
    {
        var result = new ProblemDetails { Status = error.Status, Title = error.Detail, Instance = controller.Request.Path };
        result.Extensions["code"] = error.Code ?? Code(error.Status);
        result.Extensions["traceId"] = TraceId(controller.HttpContext);
        return new ObjectResult(result) { StatusCode = error.Status, ContentTypes = { "application/problem+json" } };
    }
}
