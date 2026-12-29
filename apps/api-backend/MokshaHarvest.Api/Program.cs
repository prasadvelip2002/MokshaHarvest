using System.IO.Compression;
using System.Text;
using System.Threading.RateLimiting;
using FluentValidation;
using Microsoft.AspNetCore.Authentication.JwtBearer;
using Microsoft.AspNetCore.OutputCaching;
using Microsoft.AspNetCore.RateLimiting;
using Microsoft.AspNetCore.ResponseCompression;
using Microsoft.Extensions.FileProviders;
using Microsoft.IdentityModel.Tokens;
using Microsoft.OpenApi.Models;
using MokshaHarvest.Api.Middleware;
using MokshaHarvest.Api.Services;
using MokshaHarvest.Application.Interfaces;
using MokshaHarvest.Application.Validators;
using MokshaHarvest.Infrastructure;
using MokshaHarvest.Infrastructure.Persistence;
using Serilog;

var builder = WebApplication.CreateBuilder(args);

// Load local .env if present (gitignored) so ConnectionStrings__DefaultConnection & secrets work out-of-the-box
foreach (var envCandidate in new[]
{
    Path.Combine(builder.Environment.ContentRootPath, ".env"),
    Path.Combine(builder.Environment.ContentRootPath, "..", ".env")
})
{
    if (!File.Exists(envCandidate)) continue;
    foreach (var line in File.ReadAllLines(envCandidate))
    {
        var trimmed = line.Trim();
        if (string.IsNullOrEmpty(trimmed) || trimmed.StartsWith('#')) continue;
        var idx = trimmed.IndexOf('=');
        if (idx <= 0) continue;
        var key = trimmed[..idx].Trim().Replace("__", ":");
        var val = trimmed[(idx + 1)..].Trim().Trim('"');
        if (!string.IsNullOrEmpty(val))
            builder.Configuration[key] = val;
    }
}

builder.Host.UseSerilog((ctx, lc) => lc
    .ReadFrom.Configuration(ctx.Configuration)
    .Enrich.FromLogContext()
    .WriteTo.Console());

builder.Services.AddMemoryCache(opt =>
{
    opt.SizeLimit = 2048;
});

builder.Services.AddOutputCache(options =>
{
    options.SizeLimit = 64 * 1024 * 1024; // 64 MB RAM ceiling for cached public responses
    options.AddPolicy("CatalogueList", policy => policy.AddPolicy<PublicCatalogueOutputCachePolicy>().Expire(TimeSpan.FromMinutes(5)).Tag(CatalogueCacheService.CatalogueTag));
    options.AddPolicy("CatalogueDetail", policy => policy.AddPolicy<PublicCatalogueOutputCachePolicy>().Expire(TimeSpan.FromMinutes(5)).Tag(CatalogueCacheService.CatalogueTag));
    options.AddPolicy("Banners", policy => policy.AddPolicy<PublicCatalogueOutputCachePolicy>().Expire(TimeSpan.FromMinutes(5)).Tag(CatalogueCacheService.BannersTag));
    options.AddPolicy("PublicSettings", policy => policy.AddPolicy<PublicCatalogueOutputCachePolicy>().Expire(TimeSpan.FromMinutes(5)).Tag(CatalogueCacheService.SettingsTag));
});

builder.Services.AddSingleton<CatalogueCacheService>();
builder.Services.AddSingleton<ICatalogueCacheInvalidator>(sp => sp.GetRequiredService<CatalogueCacheService>());

builder.Services.AddResponseCompression(options =>
{
    options.EnableForHttps = true;
    options.Providers.Add<BrotliCompressionProvider>();
    options.Providers.Add<GzipCompressionProvider>();
});
builder.Services.Configure<BrotliCompressionProviderOptions>(opt => opt.Level = CompressionLevel.Fastest);
builder.Services.Configure<GzipCompressionProviderOptions>(opt => opt.Level = CompressionLevel.Fastest);

builder.Services.AddControllers();
builder.Services.AddEndpointsApiExplorer();
builder.Services.AddSwaggerGen(c =>
{
    c.SwaggerDoc("v1", new OpenApiInfo
    {
        Title = "Moksha Harvest E-Commerce API",
        Version = "v1",
        Description = "Production REST API for Moksha Harvest (Pure • Natural • Authentic)"
    });
    c.AddSecurityDefinition("Bearer", new OpenApiSecurityScheme
    {
        Name = "Authorization",
        Type = SecuritySchemeType.Http,
        Scheme = "bearer",
        BearerFormat = "JWT",
        In = ParameterLocation.Header
    });
    c.AddSecurityRequirement(new OpenApiSecurityRequirement
    {
        {
            new OpenApiSecurityScheme
            {
                Reference = new OpenApiReference { Type = ReferenceType.SecurityScheme, Id = "Bearer" }
            },
            Array.Empty<string>()
        }
    });
});

builder.Services.AddValidatorsFromAssemblyContaining<RegisterRequestValidator>();

var useInMemory = builder.Configuration.GetValue<bool>("UseInMemoryDatabase");
builder.Services.AddInfrastructure(builder.Configuration, useInMemoryForTests: useInMemory);

var jwtSecret = builder.Configuration["Jwt:Secret"];
if (string.IsNullOrWhiteSpace(jwtSecret))
    throw new InvalidOperationException("Jwt:Secret must be configured via environment variables or appsettings.");

builder.Services.AddAuthentication(JwtBearerDefaults.AuthenticationScheme)
    .AddJwtBearer(options =>
    {
        options.TokenValidationParameters = new TokenValidationParameters
        {
            ValidateIssuer = true,
            ValidateAudience = true,
            ValidateLifetime = true,
            ValidateIssuerSigningKey = true,
            ValidIssuer = builder.Configuration["Jwt:Issuer"] ?? "MokshaHarvestApi",
            ValidAudience = builder.Configuration["Jwt:Audience"] ?? "MokshaHarvestWeb",
            IssuerSigningKey = new SymmetricSecurityKey(Encoding.UTF8.GetBytes(jwtSecret)),
            ClockSkew = TimeSpan.FromMinutes(1)
        };
    });

builder.Services.AddAuthorization();

var configuredOrigins = builder.Configuration.GetSection("Cors:AllowedOrigins").Get<string[]>() ?? [];
var singleCorsValue = builder.Configuration["Cors:AllowedOrigins"];
var splitOrigins = string.IsNullOrWhiteSpace(singleCorsValue)
    ? Array.Empty<string>()
    : singleCorsValue.Split(',', StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries);

var allowedOrigins = configuredOrigins
    .Concat(splitOrigins)
    .Concat(["http://localhost:3000", "https://moksha-harvest.vercel.app"])
    .Select(o => o.Trim().TrimEnd('/'))
    .Where(o => !string.IsNullOrWhiteSpace(o))
    .Distinct(StringComparer.OrdinalIgnoreCase)
    .ToArray();

builder.Services.AddCors(options =>
{
    options.AddPolicy("StorefrontCors", policy =>
    {
        policy.WithOrigins(allowedOrigins)
            .AllowAnyHeader()
            .AllowAnyMethod()
            .AllowCredentials();
    });
});

builder.Services.AddRateLimiter(options =>
{
    options.RejectionStatusCode = StatusCodes.Status429TooManyRequests;
    static string GetClientIp(HttpContext ctx) =>
        ctx.Connection.RemoteIpAddress?.ToString() ?? "unknown";

    options.AddPolicy("auth", ctx => RateLimitPartition.GetFixedWindowLimiter(
        partitionKey: $"auth:{GetClientIp(ctx)}",
        factory: _ => new FixedWindowRateLimiterOptions
        {
            Window = TimeSpan.FromMinutes(1),
            PermitLimit = 30,
            QueueLimit = 0
        }));
    options.AddPolicy("checkout", ctx => RateLimitPartition.GetFixedWindowLimiter(
        partitionKey: $"checkout:{GetClientIp(ctx)}",
        factory: _ => new FixedWindowRateLimiterOptions
        {
            Window = TimeSpan.FromMinutes(1),
            PermitLimit = 15,
            QueueLimit = 0
        }));
    options.AddPolicy("publicForms", ctx => RateLimitPartition.GetFixedWindowLimiter(
        partitionKey: $"forms:{GetClientIp(ctx)}",
        factory: _ => new FixedWindowRateLimiterOptions
        {
            Window = TimeSpan.FromMinutes(1),
            PermitLimit = 10,
            QueueLimit = 0
        }));
});

var healthChecks = builder.Services.AddHealthChecks();
var defaultConn = builder.Configuration.GetConnectionString("DefaultConnection");
if (!useInMemory && !string.IsNullOrWhiteSpace(defaultConn))
{
    healthChecks.AddNpgSql(PostgresConnectionHelper.Normalize(defaultConn), name: "neon-postgresql");
}

var app = builder.Build();

app.UseMiddleware<GlobalExceptionMiddleware>();

// Security headers
app.Use(async (ctx, next) =>
{
    ctx.Response.Headers["X-Content-Type-Options"] = "nosniff";
    ctx.Response.Headers["X-Frame-Options"] = "DENY";
    ctx.Response.Headers["Referrer-Policy"] = "strict-origin-when-cross-origin";
    await next();
});

if (app.Environment.IsDevelopment())
{
    app.UseSwagger();
    app.UseSwaggerUI();
}
else
{
    app.UseHsts();
}

var webRootPath = Path.Combine(app.Environment.ContentRootPath, "wwwroot");
var uploadsPath = Path.Combine(webRootPath, "uploads");
Directory.CreateDirectory(uploadsPath);

app.UseResponseCompression();
app.UseStaticFiles(new StaticFileOptions
{
    FileProvider = new PhysicalFileProvider(webRootPath)
});
app.UseCors("StorefrontCors");
app.UseOutputCache();
app.UseRateLimiter();
app.UseAuthentication();
app.UseAuthorization();

app.MapControllers();
app.MapHealthChecks("/health");

if (!app.Environment.IsEnvironment("Testing"))
{
    try
    {
        await DbInitializer.SeedAsync(app.Services, app.Environment);
        _ = Task.Run(() => WarmCatalogueCacheAsync(app.Services));
    }
    catch (Exception ex)
    {
        Log.Warning(ex, "Database initialization skipped or failed (ensure Neon PostgreSQL connection string is reachable).");
    }
}

app.Run();

static async Task WarmCatalogueCacheAsync(IServiceProvider rootServices)
{
    try
    {
        using var scope = rootServices.CreateScope();
        var cache = scope.ServiceProvider.GetRequiredService<CatalogueCacheService>();
        var catalogue = scope.ServiceProvider.GetRequiredService<ICatalogueService>();

        await cache.GetOrCreateAsync(
            "categories:all",
            CatalogueCacheService.CatalogueTag,
            TimeSpan.FromMinutes(5),
            catalogue.GetCategoriesAsync);

        var homeQuery = new MokshaHarvest.Application.DTOs.ProductFilterQuery(PageSize: 20);
        await cache.GetOrCreateAsync(
            CatalogueCacheService.BuildProductsKey(homeQuery),
            CatalogueCacheService.CatalogueTag,
            TimeSpan.FromMinutes(5),
            token => catalogue.GetProductsAsync(homeQuery, token));

        var shopQuery = new MokshaHarvest.Application.DTOs.ProductFilterQuery(PageSize: 12);
        await cache.GetOrCreateAsync(
            CatalogueCacheService.BuildProductsKey(shopQuery),
            CatalogueCacheService.CatalogueTag,
            TimeSpan.FromMinutes(5),
            token => catalogue.GetProductsAsync(shopQuery, token));
    }
    catch (Exception ex)
    {
        Log.Debug(ex, "Background catalogue cache warmup skipped.");
    }
}

public partial class Program { }

/// <summary>
/// Caches strictly public, non-user-specific catalogue GET responses even when callers send
/// Authorization headers or cookies, with single-flight locking enabled.
/// </summary>
file sealed class PublicCatalogueOutputCachePolicy : IOutputCachePolicy
{
    public ValueTask CacheRequestAsync(OutputCacheContext context, CancellationToken cancellation)
    {
        var req = context.HttpContext.Request;
        var isCacheableMethod = HttpMethods.IsGet(req.Method) || HttpMethods.IsHead(req.Method);
        context.EnableOutputCaching = true;
        context.AllowCacheLookup = isCacheableMethod;
        context.AllowCacheStorage = isCacheableMethod;
        context.AllowLocking = true;
        context.CacheVaryByRules.QueryKeys = "*";
        context.CacheVaryByRules.RouteValueNames = "*";
        return ValueTask.CompletedTask;
    }

    public ValueTask ServeFromCacheAsync(OutputCacheContext context, CancellationToken cancellation)
        => ValueTask.CompletedTask;

    public ValueTask ServeResponseAsync(OutputCacheContext context, CancellationToken cancellation)
    {
        var response = context.HttpContext.Response;
        if (response.StatusCode != StatusCodes.Status200OK)
        {
            context.AllowCacheStorage = false;
        }
        return ValueTask.CompletedTask;
    }
}
