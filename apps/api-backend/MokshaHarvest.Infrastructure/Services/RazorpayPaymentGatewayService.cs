using System.Net.Http.Headers;
using System.Security.Cryptography;
using System.Text;
using System.Text.Json;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.Hosting;
using Microsoft.Extensions.Logging;
using MokshaHarvest.Application.Interfaces;

namespace MokshaHarvest.Infrastructure.Services;

public class RazorpayPaymentGatewayService : IPaymentGatewayService
{
    private readonly HttpClient _http;
    private readonly IHostEnvironment _env;
    private readonly ILogger<RazorpayPaymentGatewayService> _logger;
    private readonly string _keyId;
    private readonly string _keySecret;
    private readonly string _webhookSecret;

    public RazorpayPaymentGatewayService(
        HttpClient http,
        IConfiguration config,
        IHostEnvironment env,
        ILogger<RazorpayPaymentGatewayService> logger)
    {
        _http = http;
        _env = env;
        _logger = logger;
        _keyId = config["Razorpay:KeyId"] ?? string.Empty;
        _keySecret = config["Razorpay:KeySecret"] ?? string.Empty;
        _webhookSecret = config["Razorpay:WebhookSecret"] ?? string.Empty;
    }

    public bool IsConfigured => !string.IsNullOrWhiteSpace(_keyId) && !string.IsNullOrWhiteSpace(_keySecret);
    public string PublicKeyId => _keyId;

    public async Task<RazorpayOrderCreateResult> CreateOrderAsync(
        decimal amountInInr,
        string receiptNumber,
        string currency = "INR",
        CancellationToken ct = default)
    {
        var amountPaise = (long)Math.Round(amountInInr * 100m, MidpointRounding.AwayFromZero);

        if (!IsConfigured)
        {
            if (_env.IsProduction())
            {
                return new RazorpayOrderCreateResult(false, string.Empty, false,
                    "Razorpay credentials are not configured in production environment.");
            }

            // Clearly identified development adapter when Razorpay keys are absent locally
            var simOrderId = $"order_dev_{Guid.NewGuid():N}"[..24];
            _logger.LogWarning("Razorpay credentials missing; using development test order id {OrderId} for receipt {Receipt}.",
                simOrderId, receiptNumber);
            return new RazorpayOrderCreateResult(true, simOrderId, IsSimulated: true);
        }

        var authBytes = Encoding.ASCII.GetBytes($"{_keyId}:{_keySecret}");
        using var req = new HttpRequestMessage(HttpMethod.Post, "https://api.razorpay.com/v1/orders");
        req.Headers.Authorization = new AuthenticationHeaderValue("Basic", Convert.ToBase64String(authBytes));
        req.Content = new StringContent(JsonSerializer.Serialize(new
        {
            amount = amountPaise,
            currency,
            receipt = receiptNumber,
            payment_capture = 1
        }), Encoding.UTF8, "application/json");

        var resp = await _http.SendAsync(req, ct);
        var body = await resp.Content.ReadAsStringAsync(ct);
        if (!resp.IsSuccessStatusCode)
        {
            _logger.LogError("Razorpay order creation failed ({StatusCode}): {Body}", resp.StatusCode, body);
            return new RazorpayOrderCreateResult(false, string.Empty, false, "Failed to create Razorpay order.");
        }

        using var doc = JsonDocument.Parse(body);
        var orderId = doc.RootElement.GetProperty("id").GetString() ?? string.Empty;
        return new RazorpayOrderCreateResult(true, orderId, IsSimulated: false);
    }

    public bool VerifyPaymentSignature(string razorpayOrderId, string razorpayPaymentId, string razorpaySignature)
    {
        if (!IsConfigured)
        {
            // Never accept unverified signatures in Production
            if (_env.IsProduction()) return false;
            return razorpayOrderId.StartsWith("order_dev_", StringComparison.Ordinal) &&
                   razorpaySignature == ComputeHmacSha256($"{razorpayOrderId}|{razorpayPaymentId}", "dev_razorpay_secret");
        }

        var expected = ComputeHmacSha256($"{razorpayOrderId}|{razorpayPaymentId}", _keySecret);
        return CryptographicOperations.FixedTimeEquals(
            Encoding.UTF8.GetBytes(expected),
            Encoding.UTF8.GetBytes(razorpaySignature.Trim()));
    }

    public bool VerifyWebhookSignature(string payload, string signatureHeader)
    {
        if (string.IsNullOrWhiteSpace(signatureHeader)) return false;

        var secret = string.IsNullOrWhiteSpace(_webhookSecret)
            ? (_env.IsProduction() ? string.Empty : "dev_webhook_secret")
            : _webhookSecret;

        if (string.IsNullOrWhiteSpace(secret)) return false;

        var expected = ComputeHmacSha256(payload, secret);
        return CryptographicOperations.FixedTimeEquals(
            Encoding.UTF8.GetBytes(expected),
            Encoding.UTF8.GetBytes(signatureHeader.Trim()));
    }

    public async Task<RazorpayRefundResult> CreateRefundAsync(
        string razorpayPaymentId,
        decimal amountInInr,
        string reason,
        CancellationToken ct = default)
    {
        var amountPaise = (long)Math.Round(amountInInr * 100m, MidpointRounding.AwayFromZero);

        if (!IsConfigured)
        {
            if (_env.IsProduction())
                return new RazorpayRefundResult(false, string.Empty, false, "Razorpay credentials not configured.");

            return new RazorpayRefundResult(true, $"rfnd_dev_{Guid.NewGuid():N}"[..22], IsSimulated: true);
        }

        var authBytes = Encoding.ASCII.GetBytes($"{_keyId}:{_keySecret}");
        using var req = new HttpRequestMessage(HttpMethod.Post, $"https://api.razorpay.com/v1/payments/{razorpayPaymentId}/refund");
        req.Headers.Authorization = new AuthenticationHeaderValue("Basic", Convert.ToBase64String(authBytes));
        req.Content = new StringContent(JsonSerializer.Serialize(new
        {
            amount = amountPaise,
            notes = new { reason }
        }), Encoding.UTF8, "application/json");

        var resp = await _http.SendAsync(req, ct);
        var body = await resp.Content.ReadAsStringAsync(ct);
        if (!resp.IsSuccessStatusCode)
        {
            _logger.LogError("Razorpay refund failed ({StatusCode}): {Body}", resp.StatusCode, body);
            return new RazorpayRefundResult(false, string.Empty, false, "Failed to initiate refund at Razorpay.");
        }

        using var doc = JsonDocument.Parse(body);
        var refundId = doc.RootElement.GetProperty("id").GetString() ?? string.Empty;
        return new RazorpayRefundResult(true, refundId, IsSimulated: false);
    }

    public static string ComputeHmacSha256(string data, string secret)
    {
        using var hmac = new HMACSHA256(Encoding.UTF8.GetBytes(secret));
        var hash = hmac.ComputeHash(Encoding.UTF8.GetBytes(data));
        return Convert.ToHexString(hash).ToLowerInvariant();
    }
}
