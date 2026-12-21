using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Hosting;
using Microsoft.Extensions.Logging;
using MokshaHarvest.Application.Interfaces;
using MokshaHarvest.Domain.Exceptions;

namespace MokshaHarvest.Infrastructure.Services;

public class FileStorageService : IFileStorageService
{
    private static readonly HashSet<string> AllowedExtensions = [".jpg", ".jpeg", ".png", ".webp"];
    private static readonly HashSet<string> AllowedMimeTypes = ["image/jpeg", "image/png", "image/webp"];
    private const long MaxFileSizeBytes = 5 * 1024 * 1024; // 5 MB

    private readonly IConfiguration _config;
    private readonly IHostEnvironment _env;

    public FileStorageService(IConfiguration config, IHostEnvironment env)
    {
        _config = config;
        _env = env;
    }

    public async Task<string> SaveImageAsync(Stream fileStream, string fileName, string contentType, string folder, CancellationToken ct = default)
    {
        var ext = Path.GetExtension(fileName).ToLowerInvariant();
        if (!AllowedExtensions.Contains(ext) || !AllowedMimeTypes.Contains(contentType.ToLowerInvariant()))
            throw new DomainException("Only JPG, PNG, and WebP images are permitted.", "invalid_file_type");

        if (fileStream.Length is <= 0 or > MaxFileSizeBytes)
            throw new DomainException("Image size must be between 1 byte and 5 MB.", "invalid_file_size");

        // Local safe upload fallback (Cloudinary integration hook ready via Cloudinary:CloudName/ApiKey/ApiSecret)
        var safeFolder = new string(folder.Where(c => char.IsLetterOrDigit(c) || c == '-').ToArray());
        if (string.IsNullOrWhiteSpace(safeFolder)) safeFolder = "uploads";

        var uploadRoot = Path.Combine(_env.ContentRootPath, "wwwroot", "uploads", safeFolder);
        Directory.CreateDirectory(uploadRoot);

        var safeName = $"{Guid.NewGuid():N}{ext}";
        var fullPath = Path.Combine(uploadRoot, safeName);

        await using var fs = File.Create(fullPath);
        await fileStream.CopyToAsync(fs, ct);

        return $"/uploads/{safeFolder}/{safeName}";
    }
}

public class ReservationCleanupHostedService : BackgroundService
{
    private readonly IServiceScopeFactory _scopeFactory;
    private readonly ILogger<ReservationCleanupHostedService> _logger;

    public ReservationCleanupHostedService(IServiceScopeFactory scopeFactory, ILogger<ReservationCleanupHostedService> logger)
    {
        _scopeFactory = scopeFactory;
        _logger = logger;
    }

    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        while (!stoppingToken.IsCancellationRequested)
        {
            try
            {
                await Task.Delay(TimeSpan.FromMinutes(5), stoppingToken);
                using var scope = _scopeFactory.CreateScope();
                var checkoutSvc = scope.ServiceProvider.GetRequiredService<ICheckoutAndOrderService>();
                var released = await checkoutSvc.ReleaseExpiredReservationsAsync(stoppingToken);
                if (released > 0)
                    _logger.LogInformation("Released {Count} expired pending-payment inventory reservations.", released);
            }
            catch (OperationCanceledException)
            {
                break;
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Error in ReservationCleanupHostedService");
            }
        }
    }
}
