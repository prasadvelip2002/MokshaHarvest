using System.Net.Http.Headers;
using System.Security.Cryptography;
using System.Text;
using System.Text.Json;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.Logging;
using MokshaHarvest.Application.Interfaces;
using MokshaHarvest.Domain.Entities;
using MokshaHarvest.Domain.Enums;

namespace MokshaHarvest.Infrastructure.Services;

public class WhatsAppCloudService : IWhatsAppService
{
    private readonly HttpClient _http;
    private readonly IAppDbContext _db;
    private readonly ILogger<WhatsAppCloudService> _logger;
    private readonly string _accessToken;
    private readonly string _phoneNumberId;
    private readonly string _appSecret;

    public WhatsAppCloudService(
        HttpClient http,
        IAppDbContext db,
        IConfiguration config,
        ILogger<WhatsAppCloudService> logger)
    {
        _http = http;
        _db = db;
        _logger = logger;
        _accessToken = config["WhatsApp:AccessToken"] ?? string.Empty;
        _phoneNumberId = config["WhatsApp:PhoneNumberId"] ?? string.Empty;
        _appSecret = config["WhatsApp:AppSecret"] ?? string.Empty;
    }

    public bool IsConfigured => !string.IsNullOrWhiteSpace(_accessToken) && !string.IsNullOrWhiteSpace(_phoneNumberId);

    public async Task SendTemplateNotificationAsync(
        Guid? orderId,
        string phoneNumber,
        string templateName,
        Dictionary<string, string> parameters,
        CancellationToken ct = default)
    {
        var normalizedPhone = NormalizeIndianPhone(phoneNumber);
        var msgRecord = new WhatsAppMessage
        {
            OrderId = orderId,
            PhoneNumber = MaskPhone(normalizedPhone),
            TemplateName = templateName,
            Direction = "Outbound",
            PayloadJson = JsonSerializer.Serialize(parameters)
        };

        var notification = new Notification
        {
            OrderId = orderId,
            Channel = NotificationChannel.WhatsApp,
            TemplateKey = templateName,
            Recipient = MaskPhone(normalizedPhone),
            Subject = $"WhatsApp: {templateName}",
            MessageBody = JsonSerializer.Serialize(parameters)
        };

        if (!IsConfigured)
        {
            msgRecord.DeliveryStatus = "DevSimulated";
            notification.Status = NotificationStatus.Sent;
            notification.SentAtUtc = DateTime.UtcNow;
            _logger.LogInformation("[WhatsApp Dev Adapter] Template {Template} queued for {MaskedPhone} (OrderId: {OrderId})",
                templateName, MaskPhone(normalizedPhone), orderId);
        }
        else
        {
            try
            {
                using var req = new HttpRequestMessage(
                    HttpMethod.Post,
                    $"https://graph.facebook.com/v21.0/{_phoneNumberId}/messages");
                req.Headers.Authorization = new AuthenticationHeaderValue("Bearer", _accessToken);

                var components = new[]
                {
                    new
                    {
                        type = "body",
                        parameters = parameters.Values.Select(v => new { type = "text", text = v }).ToArray()
                    }
                };

                req.Content = new StringContent(JsonSerializer.Serialize(new
                {
                    messaging_product = "whatsapp",
                    to = normalizedPhone,
                    type = "template",
                    template = new
                    {
                        name = templateName,
                        language = new { code = "en" },
                        components
                    }
                }), Encoding.UTF8, "application/json");

                var resp = await _http.SendAsync(req, ct);
                var body = await resp.Content.ReadAsStringAsync(ct);

                if (resp.IsSuccessStatusCode)
                {
                    using var doc = JsonDocument.Parse(body);
                    var msgId = doc.RootElement.TryGetProperty("messages", out var msgs) && msgs.GetArrayLength() > 0
                        ? msgs[0].GetProperty("id").GetString()
                        : null;
                    msgRecord.ProviderMessageId = msgId;
                    msgRecord.DeliveryStatus = "Sent";
                    notification.Status = NotificationStatus.Sent;
                    notification.SentAtUtc = DateTime.UtcNow;
                }
                else
                {
                    msgRecord.DeliveryStatus = "Failed";
                    msgRecord.ErrorMessage = $"HTTP {(int)resp.StatusCode}";
                    notification.Status = NotificationStatus.Failed;
                    notification.ErrorMessage = msgRecord.ErrorMessage;
                    _logger.LogWarning("WhatsApp Cloud API failed ({StatusCode}) for template {Template}.", resp.StatusCode, templateName);
                }
            }
            catch (Exception ex)
            {
                msgRecord.DeliveryStatus = "Failed";
                msgRecord.ErrorMessage = ex.Message;
                notification.Status = NotificationStatus.Failed;
                notification.ErrorMessage = ex.Message;
                _logger.LogError(ex, "Error sending WhatsApp template {Template}", templateName);
            }
        }

        _db.WhatsAppMessages.Add(msgRecord);
        _db.Notifications.Add(notification);
        await _db.SaveChangesAsync(ct);
    }

    public bool VerifyWebhookSignature(string payload, string signatureHeader)
    {
        if (string.IsNullOrWhiteSpace(_appSecret) || string.IsNullOrWhiteSpace(signatureHeader))
            return false;

        var cleaned = signatureHeader.StartsWith("sha256=", StringComparison.OrdinalIgnoreCase)
            ? signatureHeader[7..]
            : signatureHeader;

        using var hmac = new HMACSHA256(Encoding.UTF8.GetBytes(_appSecret));
        var expected = Convert.ToHexString(hmac.ComputeHash(Encoding.UTF8.GetBytes(payload))).ToLowerInvariant();
        return CryptographicOperations.FixedTimeEquals(Encoding.UTF8.GetBytes(expected), Encoding.UTF8.GetBytes(cleaned));
    }

    private static string NormalizeIndianPhone(string raw)
    {
        var digits = new string(raw.Where(char.IsDigit).ToArray());
        if (digits.Length == 10) return $"91{digits}";
        return digits;
    }

    private static string MaskPhone(string phone)
    {
        if (phone.Length <= 4) return "****";
        return $"{new string('*', phone.Length - 4)}{phone[^4..]}";
    }
}
