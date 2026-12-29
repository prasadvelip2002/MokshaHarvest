using System.Net.Http.Headers;
using System.Security.Cryptography;
using System.Text;
using System.Text.Json;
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

    private readonly HttpClient _http;
    private readonly IConfiguration _config;
    private readonly IHostEnvironment _env;
    private readonly ILogger<FileStorageService> _logger;

    public FileStorageService(HttpClient http, IConfiguration config, IHostEnvironment env, ILogger<FileStorageService> logger)
    {
        _http = http;
        _config = config;
        _env = env;
        _logger = logger;
    }

    public async Task<string> SaveImageAsync(Stream fileStream, string fileName, string contentType, string folder, CancellationToken ct = default)
    {
        var ext = Path.GetExtension(fileName).ToLowerInvariant();
        if (!AllowedExtensions.Contains(ext) || !AllowedMimeTypes.Contains(contentType.ToLowerInvariant()))
            throw new DomainException("Only JPG, PNG, and WebP images are permitted.", "invalid_file_type");

        if (fileStream.Length is <= 0 or > MaxFileSizeBytes)
            throw new DomainException("Image size must be between 1 byte and 5 MB.", "invalid_file_size");

        // Validate real image magic bytes (prevents spoofed Content-Type or disguised scripts/HTML)
        var header = new byte[12];
        var bytesRead = 0;
        while (bytesRead < header.Length)
        {
            var read = await fileStream.ReadAsync(header.AsMemory(bytesRead, header.Length - bytesRead), ct);
            if (read == 0) break;
            bytesRead += read;
        }

        if (!HasValidImageSignature(ext, header.AsSpan(0, bytesRead)))
            throw new DomainException("The uploaded file is not a valid JPG, PNG, or WebP image.", "invalid_file_signature");

        var safeFolder = new string(folder.Where(c => char.IsLetterOrDigit(c) || c == '-').ToArray());
        if (string.IsNullOrWhiteSpace(safeFolder)) safeFolder = "uploads";

        var cloudName = _config["Cloudinary:CloudName"]?.Trim();
        var apiKey = _config["Cloudinary:ApiKey"]?.Trim();
        var apiSecret = _config["Cloudinary:ApiSecret"]?.Trim();

        if (!string.IsNullOrWhiteSpace(cloudName) &&
            !string.IsNullOrWhiteSpace(apiKey) &&
            !string.IsNullOrWhiteSpace(apiSecret))
        {
            using var ms = new MemoryStream();
            await ms.WriteAsync(header.AsMemory(0, bytesRead), ct);
            await fileStream.CopyToAsync(ms, ct);
            var imageBytes = ms.ToArray();

            return await UploadToCloudinaryAsync(
                imageBytes,
                $"{Guid.NewGuid():N}{ext}",
                contentType,
                $"moksha-harvest/{safeFolder}",
                cloudName,
                apiKey,
                apiSecret,
                ct);
        }

        // Local safe upload fallback when Cloudinary credentials are not configured
        var uploadRoot = Path.Combine(_env.ContentRootPath, "wwwroot", "uploads", safeFolder);
        Directory.CreateDirectory(uploadRoot);

        var safeName = $"{Guid.NewGuid():N}{ext}";
        var fullPath = Path.Combine(uploadRoot, safeName);

        await using var fs = File.Create(fullPath);
        await fs.WriteAsync(header.AsMemory(0, bytesRead), ct);
        await fileStream.CopyToAsync(fs, ct);

        return $"/uploads/{safeFolder}/{safeName}";
    }

    private async Task<string> UploadToCloudinaryAsync(
        byte[] imageBytes,
        string safeFileName,
        string contentType,
        string cloudinaryFolder,
        string cloudName,
        string apiKey,
        string apiSecret,
        CancellationToken ct)
    {
        var timestamp = DateTimeOffset.UtcNow.ToUnixTimeSeconds().ToString();
        var stringToSign = $"folder={cloudinaryFolder}&timestamp={timestamp}{apiSecret}";
        var signatureBytes = SHA1.HashData(Encoding.UTF8.GetBytes(stringToSign));
        var signature = Convert.ToHexString(signatureBytes).ToLowerInvariant();

        using var form = new MultipartFormDataContent();
        var fileContent = new ByteArrayContent(imageBytes);
        fileContent.Headers.ContentType = MediaTypeHeaderValue.Parse(contentType);
        form.Add(fileContent, "file", safeFileName);
        form.Add(new StringContent(apiKey), "api_key");
        form.Add(new StringContent(timestamp), "timestamp");
        form.Add(new StringContent(cloudinaryFolder), "folder");
        form.Add(new StringContent(signature), "signature");

        var endpoint = $"https://api.cloudinary.com/v1_1/{Uri.EscapeDataString(cloudName)}/image/upload";
        using var response = await _http.PostAsync(endpoint, form, ct);
        var body = await response.Content.ReadAsStringAsync(ct);

        if (!response.IsSuccessStatusCode)
        {
            _logger.LogError("Cloudinary upload failed ({StatusCode}): {Body}", (int)response.StatusCode, body);
            throw new DomainException("Image upload to Cloudinary failed. Please verify Cloudinary credentials.", "cloudinary_upload_failed");
        }

        using var doc = JsonDocument.Parse(body);
        if (doc.RootElement.TryGetProperty("secure_url", out var secureUrlProp))
        {
            var secureUrl = secureUrlProp.GetString();
            if (!string.IsNullOrWhiteSpace(secureUrl))
                return secureUrl;
        }

        _logger.LogError("Cloudinary upload response missing secure_url: {Body}", body);
        throw new DomainException("Cloudinary did not return a valid image URL.", "cloudinary_invalid_response");
    }

    private static bool HasValidImageSignature(string ext, ReadOnlySpan<byte> header)
    {
        if (ext is ".jpg" or ".jpeg")
            return header.Length >= 3 && header[0] == 0xFF && header[1] == 0xD8 && header[2] == 0xFF;

        if (ext == ".png")
            return header.Length >= 8 &&
                   header[0] == 0x89 && header[1] == 0x50 && header[2] == 0x4E && header[3] == 0x47 &&
                   header[4] == 0x0D && header[5] == 0x0A && header[6] == 0x1A && header[7] == 0x0A;

        if (ext == ".webp")
            return header.Length >= 12 &&
                   header[0] == 'R' && header[1] == 'I' && header[2] == 'F' && header[3] == 'F' &&
                   header[8] == 'W' && header[9] == 'E' && header[10] == 'B' && header[11] == 'P';

        return false;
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
