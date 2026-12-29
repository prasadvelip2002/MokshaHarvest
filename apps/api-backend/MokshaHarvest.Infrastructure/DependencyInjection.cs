using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using MokshaHarvest.Application.Interfaces;
using MokshaHarvest.Application.Services;
using MokshaHarvest.Domain.Entities;
using MokshaHarvest.Infrastructure.Persistence;
using MokshaHarvest.Infrastructure.Services;

namespace MokshaHarvest.Infrastructure;

public static class DependencyInjection
{
    public static IServiceCollection AddInfrastructure(this IServiceCollection services, IConfiguration config, bool useInMemoryForTests = false)
    {
        if (!useInMemoryForTests)
        {
            var rawConnStr = config.GetConnectionString("DefaultConnection")
                ?? throw new InvalidOperationException("ConnectionStrings:DefaultConnection must be configured for PostgreSQL (Neon).");
            var connStr = PostgresConnectionHelper.Normalize(rawConnStr);

            services.AddDbContext<AppDbContext>(options =>
                options.UseNpgsql(connStr, npgsql =>
                {
                    npgsql.MigrationsAssembly(typeof(AppDbContext).Assembly.FullName);
                    npgsql.EnableRetryOnFailure(maxRetryCount: 3, maxRetryDelay: TimeSpan.FromSeconds(5), errorCodesToAdd: null);
                }));
        }

        services.AddScoped<IAppDbContext>(sp => sp.GetRequiredService<AppDbContext>());

        services.AddIdentityCore<ApplicationUser>(options =>
        {
            options.User.RequireUniqueEmail = true;
            options.Password.RequiredLength = 8;
            options.Password.RequireDigit = true;
            options.Password.RequireLowercase = true;
            options.Password.RequireUppercase = true;
            options.Password.RequireNonAlphanumeric = false;
            options.Lockout.AllowedForNewUsers = true;
            options.Lockout.MaxFailedAccessAttempts = 5;
            options.Lockout.DefaultLockoutTimeSpan = TimeSpan.FromMinutes(15);
        })
        .AddRoles<ApplicationRole>()
        .AddEntityFrameworkStores<AppDbContext>()
        .AddSignInManager()
        .AddDefaultTokenProviders();

        services.AddScoped<ITokenService, TokenService>();
        services.AddHttpClient<IGoogleAuthService, GoogleAuthService>();
        services.AddHttpClient<IPaymentGatewayService, RazorpayPaymentGatewayService>();
        services.AddHttpClient<IWhatsAppService, WhatsAppCloudService>();
        services.AddScoped<IEmailService, SmtpEmailService>();
        services.AddHttpClient<IFileStorageService, FileStorageService>();

        services.AddScoped<ICatalogueService, CatalogueService>();
        services.AddScoped<ICartService, CartService>();
        services.AddScoped<IWishlistService, WishlistService>();
        services.AddScoped<ICheckoutAndOrderService, CheckoutAndOrderService>();

        services.AddHostedService<ReservationCleanupHostedService>();

        return services;
    }
}
