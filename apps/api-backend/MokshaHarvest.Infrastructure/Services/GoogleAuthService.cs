using System.IdentityModel.Tokens.Jwt;
using System.Security.Claims;
using System.Text.Json;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.Logging;
using Microsoft.IdentityModel.Tokens;
using MokshaHarvest.Application.Interfaces;
using MokshaHarvest.Domain.Exceptions;

namespace MokshaHarvest.Infrastructure.Services;

public class GoogleAuthService : IGoogleAuthService
{
    private const string GoogleJwksUrl = "https://www.googleapis.com/oauth2/v3/certs";
    private static readonly string[] ValidIssuers = ["https://accounts.google.com", "accounts.google.com"];
    private static readonly SemaphoreSlim JwksLock = new(1, 1);
    private static IList<SecurityKey>? _cachedKeys;
    private static DateTime _keysExpiresAtUtc = DateTime.MinValue;

    private readonly HttpClient _http;
    private readonly IConfiguration _config;
    private readonly ILogger<GoogleAuthService> _logger;

    public GoogleAuthService(HttpClient http, IConfiguration config, ILogger<GoogleAuthService> logger)
    {
        _http = http;
        _config = config;
        _logger = logger;
    }

    public string ClientId => (_config["Google:ClientId"] ?? string.Empty).Trim();
    public bool IsConfigured => !string.IsNullOrWhiteSpace(ClientId);

    public async Task<GoogleUserPayload> VerifyIdTokenAsync(string idToken, CancellationToken ct = default)
    {
        if (!IsConfigured)
            throw new DomainException("Google Sign-In is not configured on the server yet.", "google_not_configured", 503);

        if (string.IsNullOrWhiteSpace(idToken))
            throw new UnauthorizedDomainException("Google ID token is required.", "google_token_missing");

        var handler = new JwtSecurityTokenHandler();
        if (!handler.CanReadToken(idToken))
            throw new UnauthorizedDomainException("Invalid Google ID token format.", "google_token_invalid");

        var principal = await ValidateWithJwksAsync(handler, idToken, forceRefresh: false, ct);

        var sub = principal.FindFirstValue(JwtRegisteredClaimNames.Sub)
                  ?? principal.FindFirstValue(ClaimTypes.NameIdentifier);
        var email = principal.FindFirstValue(JwtRegisteredClaimNames.Email)
                    ?? principal.FindFirstValue(ClaimTypes.Email);
        var emailVerifiedRaw = principal.FindFirstValue("email_verified");
        var emailVerified = string.Equals(emailVerifiedRaw, "true", StringComparison.OrdinalIgnoreCase);

        if (string.IsNullOrWhiteSpace(sub) || string.IsNullOrWhiteSpace(email))
            throw new UnauthorizedDomainException("Google account did not provide required identity claims.", "google_claims_missing");

        if (!emailVerified)
            throw new UnauthorizedDomainException("Please verify your Google email address before signing in.", "google_email_unverified");

        var name = principal.FindFirstValue("name")
                   ?? principal.FindFirstValue(ClaimTypes.Name)
                   ?? email.Split('@')[0];
        var picture = principal.FindFirstValue("picture");

        return new GoogleUserPayload(sub.Trim(), email.Trim().ToLowerInvariant(), name.Trim(), true, picture);
    }

    private async Task<ClaimsPrincipal> ValidateWithJwksAsync(
        JwtSecurityTokenHandler handler,
        string idToken,
        bool forceRefresh,
        CancellationToken ct)
    {
        var keys = await GetGoogleSigningKeysAsync(forceRefresh, ct);
        var parameters = new TokenValidationParameters
        {
            ValidateIssuer = true,
            ValidIssuers = ValidIssuers,
            ValidateAudience = true,
            ValidAudience = ClientId,
            ValidateLifetime = true,
            ValidateIssuerSigningKey = true,
            IssuerSigningKeys = keys,
            ClockSkew = TimeSpan.FromMinutes(2)
        };

        try
        {
            return handler.ValidateToken(idToken, parameters, out _);
        }
        catch (SecurityTokenInvalidSignatureException) when (!forceRefresh)
        {
            // Google rotated keys — refresh JWKS once and retry
            return await ValidateWithJwksAsync(handler, idToken, forceRefresh: true, ct);
        }
        catch (SecurityTokenException ex)
        {
            _logger.LogWarning(ex, "Google ID token validation failed.");
            throw new UnauthorizedDomainException("Google sign-in token could not be verified. Please try again.", "google_token_invalid");
        }
    }

    private async Task<IList<SecurityKey>> GetGoogleSigningKeysAsync(bool forceRefresh, CancellationToken ct)
    {
        if (!forceRefresh && _cachedKeys is not null && DateTime.UtcNow < _keysExpiresAtUtc)
            return _cachedKeys;

        await JwksLock.WaitAsync(ct);
        try
        {
            if (!forceRefresh && _cachedKeys is not null && DateTime.UtcNow < _keysExpiresAtUtc)
                return _cachedKeys;

            var jwksJson = await _http.GetStringAsync(GoogleJwksUrl, ct);
            var jwks = new JsonWebKeySet(jwksJson);
            var keys = jwks.GetSigningKeys();
            if (keys.Count == 0)
                throw new DomainException("Unable to load Google signing keys.", "google_jwks_empty", 503);

            _cachedKeys = keys;
            _keysExpiresAtUtc = DateTime.UtcNow.AddHours(6);
            return keys;
        }
        catch (HttpRequestException ex)
        {
            _logger.LogError(ex, "Failed to fetch Google OAuth JWKS certificates.");
            throw new DomainException("Unable to contact Google verification service. Please try again.", "google_jwks_unreachable", 503);
        }
        catch (JsonException ex)
        {
            _logger.LogError(ex, "Invalid JSON received from Google JWKS endpoint.");
            throw new DomainException("Invalid response from Google verification service.", "google_jwks_invalid", 503);
        }
        finally
        {
            JwksLock.Release();
        }
    }
}
