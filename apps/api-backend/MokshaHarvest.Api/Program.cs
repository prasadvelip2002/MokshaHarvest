using System.Text;
using System.Threading.RateLimiting;
using FluentValidation;
using Microsoft.AspNetCore.Authentication.JwtBearer;
using Microsoft.AspNetCore.RateLimiting;
using Microsoft.IdentityModel.Tokens;
using Microsoft.OpenApi.Models;
using MokshaHarvest.Api.Middleware;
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
    options.AddFixedWindowLimiter("auth", opt =>
    {
        opt.Window = TimeSpan.FromMinutes(1);
        opt.PermitLimit = 20;
    });
    options.AddFixedWindowLimiter("checkout", opt =>
    {
        opt.Window = TimeSpan.FromMinutes(1);
        opt.PermitLimit = 15;
    });
    options.AddFixedWindowLimiter("publicForms", opt =>
    {
        opt.Window = TimeSpan.FromMinutes(1);
        opt.PermitLimit = 10;
    });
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

app.UseStaticFiles();
app.UseCors("StorefrontCors");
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
    }
    catch (Exception ex)
    {
        Log.Warning(ex, "Database initialization skipped or failed (ensure Neon PostgreSQL connection string is reachable).");
    }
}

app.Run();

public partial class Program { }
