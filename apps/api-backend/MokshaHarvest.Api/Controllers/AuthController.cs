using System.Security.Cryptography;
using System.Text;
using System.Text.Json;
using FluentValidation;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;
using Microsoft.EntityFrameworkCore;
using MokshaHarvest.Application.Common;
using MokshaHarvest.Application.DTOs;
using MokshaHarvest.Application.Interfaces;
using MokshaHarvest.Domain.Entities;
using MokshaHarvest.Domain.Exceptions;

namespace MokshaHarvest.Api.Controllers;

[Route("api/v1/auth")]
[EnableRateLimiting("auth")]
public class AuthController : BaseApiController
{
    private const string RefreshCookieName = "mh_refresh_token";
    private const string OtpLoginProvider = "MokshaOtp";
    private const string OtpTokenName = "PasswordReset";
    private const int OtpExpiryMinutes = 10;
    private const int OtpMaxAttempts = 5;
    private const int OtpResendCooldownSeconds = 60;

    private record StoredOtpPayload(
        string Hash,
        string Salt,
        DateTime ExpiresAtUtc,
        DateTime SentAtUtc,
        int Attempts
    );
    private readonly UserManager<ApplicationUser> _userManager;
    private readonly SignInManager<ApplicationUser> _signInManager;
    private readonly IAppDbContext _db;
    private readonly ITokenService _tokenService;
    private readonly ICartService _cartService;
    private readonly IWishlistService _wishlistService;
    private readonly IEmailService _emailService;
    private readonly IConfiguration _config;
    private readonly IHostEnvironment _env;
    private readonly IGoogleAuthService _googleAuth;
    private readonly ILogger<AuthController> _logger;

    public AuthController(
        UserManager<ApplicationUser> userManager,
        SignInManager<ApplicationUser> signInManager,
        IAppDbContext db,
        ITokenService tokenService,
        ICartService cartService,
        IWishlistService wishlistService,
        IEmailService emailService,
        IGoogleAuthService googleAuth,
        IConfiguration config,
        IHostEnvironment env,
        ILogger<AuthController> logger)
    {
        _userManager = userManager;
        _signInManager = signInManager;
        _db = db;
        _tokenService = tokenService;
        _cartService = cartService;
        _wishlistService = wishlistService;
        _emailService = emailService;
        _googleAuth = googleAuth;
        _config = config;
        _env = env;
        _logger = logger;
    }

    [HttpPost("register")]
    public async Task<ActionResult<ApiResponse<AuthResponseDto>>> Register(
        [FromBody] RegisterRequestDto request,
        [FromServices] IValidator<RegisterRequestDto> validator,
        CancellationToken ct)
    {
        await validator.ValidateAndThrowAsync(request, ct);

        var existing = await _userManager.FindByEmailAsync(request.Email.Trim());
        if (existing is not null)
            throw new ConflictException("An account with this email already exists.", "email_exists");

        var user = new ApplicationUser
        {
            FullName = request.FullName.Trim(),
            Email = request.Email.Trim().ToLowerInvariant(),
            UserName = request.Email.Trim().ToLowerInvariant(),
            PhoneNumber = request.PhoneNumber?.Trim(),
            IsActive = true
        };

        var createResult = await _userManager.CreateAsync(user, request.Password);
        if (!createResult.Succeeded)
        {
            var errors = createResult.Errors.Select(e => e.Description).ToList();
            return BadRequest(ApiResponse<AuthResponseDto>.Fail("Registration failed.", errors));
        }

        await _userManager.AddToRoleAsync(user, "Customer");

        _db.CustomerProfiles.Add(new CustomerProfile
        {
            UserId = user.Id,
            PreferredLanguage = "en",
            WhatsAppOptIn = request.WhatsAppOptIn,
            EmailMarketingOptIn = request.EmailMarketingOptIn
        });
        await _db.SaveChangesAsync(ct);

        var guestToken = ResolveGuestToken(request.GuestToken);
        if (!string.IsNullOrWhiteSpace(guestToken))
        {
            await _cartService.MergeGuestCartAsync(user.Id, guestToken, ct);
            await _wishlistService.MergeGuestWishlistAsync(user.Id, guestToken, ct);
        }

        var response = await IssueSessionTokensAsync(user, ct);
        await _emailService.SendEmailAsync(
            user.Email!,
            "Welcome to Moksha Harvest",
            $"<h2>Welcome, {System.Net.WebUtility.HtmlEncode(user.FullName)}!</h2><p>Thank you for creating your Moksha Harvest account.</p>",
            null, user.Id, ct);

        return Ok(ApiResponse<AuthResponseDto>.Ok(response, "Account created successfully."));
    }

    [HttpPost("login")]
    public async Task<ActionResult<ApiResponse<AuthResponseDto>>> Login(
        [FromBody] LoginRequestDto request,
        CancellationToken ct)
    {
        var user = await _userManager.FindByEmailAsync(request.Email.Trim());
        if (user is null || !user.IsActive)
            throw new UnauthorizedDomainException("Invalid email or password.", "invalid_credentials");

        var signIn = await _signInManager.CheckPasswordSignInAsync(user, request.Password, lockoutOnFailure: true);
        if (signIn.IsLockedOut)
            throw new UnauthorizedDomainException("Account temporarily locked due to multiple failed attempts. Try again in 15 minutes.", "account_locked");

        if (!signIn.Succeeded)
            throw new UnauthorizedDomainException("Invalid email or password.", "invalid_credentials");

        user.LastLoginAtUtc = DateTime.UtcNow;
        await _userManager.UpdateAsync(user);

        var guestToken = ResolveGuestToken(request.GuestToken);
        if (!string.IsNullOrWhiteSpace(guestToken))
        {
            await _cartService.MergeGuestCartAsync(user.Id, guestToken, ct);
            await _wishlistService.MergeGuestWishlistAsync(user.Id, guestToken, ct);
        }

        var response = await IssueSessionTokensAsync(user, ct);
        return Ok(ApiResponse<AuthResponseDto>.Ok(response, "Signed in successfully."));
    }

    [HttpGet("google-config")]
    public ActionResult<ApiResponse<GoogleAuthConfigDto>> GetGoogleAuthConfig()
    {
        return Ok(ApiResponse<GoogleAuthConfigDto>.Ok(
            new GoogleAuthConfigDto(
                _googleAuth.IsConfigured,
                _googleAuth.IsConfigured ? _googleAuth.ClientId : null)));
    }

    [HttpPost("google")]
    public async Task<ActionResult<ApiResponse<AuthResponseDto>>> GoogleLogin(
        [FromBody] GoogleLoginRequestDto request,
        CancellationToken ct)
    {
        var payload = await _googleAuth.VerifyIdTokenAsync(request.IdToken, ct);
        const string provider = "Google";

        var user = await _userManager.FindByLoginAsync(provider, payload.Subject);
        var isNewUser = false;

        if (user is null)
        {
            user = await _userManager.FindByEmailAsync(payload.Email);
            if (user is not null)
            {
                if (!user.IsActive)
                    throw new UnauthorizedDomainException("This account has been deactivated.", "account_inactive");

                var linkResult = await _userManager.AddLoginAsync(user, new UserLoginInfo(provider, payload.Subject, provider));
                if (!linkResult.Succeeded)
                {
                    var errors = linkResult.Errors.Select(e => e.Description).ToList();
                    return BadRequest(ApiResponse<AuthResponseDto>.Fail("Unable to link Google account.", errors));
                }

                if (!user.EmailConfirmed)
                {
                    user.EmailConfirmed = true;
                }
            }
            else
            {
                isNewUser = true;
                user = new ApplicationUser
                {
                    FullName = payload.FullName,
                    Email = payload.Email,
                    UserName = payload.Email,
                    EmailConfirmed = true,
                    IsActive = true
                };

                var createResult = await _userManager.CreateAsync(user);
                if (!createResult.Succeeded)
                {
                    var errors = createResult.Errors.Select(e => e.Description).ToList();
                    return BadRequest(ApiResponse<AuthResponseDto>.Fail("Google sign-up failed.", errors));
                }

                await _userManager.AddToRoleAsync(user, "Customer");
                await _userManager.AddLoginAsync(user, new UserLoginInfo(provider, payload.Subject, provider));

                _db.CustomerProfiles.Add(new CustomerProfile
                {
                    UserId = user.Id,
                    PreferredLanguage = "en",
                    WhatsAppOptIn = false,
                    EmailMarketingOptIn = false
                });
                await _db.SaveChangesAsync(ct);
            }
        }
        else if (!user.IsActive)
        {
            throw new UnauthorizedDomainException("This account has been deactivated.", "account_inactive");
        }

        user.LastLoginAtUtc = DateTime.UtcNow;
        await _userManager.UpdateAsync(user);

        var guestToken = ResolveGuestToken(request.GuestToken);
        if (!string.IsNullOrWhiteSpace(guestToken))
        {
            await _cartService.MergeGuestCartAsync(user.Id, guestToken, ct);
            await _wishlistService.MergeGuestWishlistAsync(user.Id, guestToken, ct);
        }

        var response = await IssueSessionTokensAsync(user, ct);

        if (isNewUser && !string.IsNullOrWhiteSpace(user.Email))
        {
            await _emailService.SendEmailAsync(
                user.Email,
                "Welcome to Moksha Harvest",
                $"<h2>Welcome, {System.Net.WebUtility.HtmlEncode(user.FullName)}!</h2><p>Thank you for signing up with Google at Moksha Harvest.</p>",
                null, user.Id, ct);
        }

        return Ok(ApiResponse<AuthResponseDto>.Ok(
            response,
            isNewUser ? "Account created with Google." : "Signed in with Google."));
    }

    [HttpPost("refresh")]
    public async Task<ActionResult<ApiResponse<AuthResponseDto>>> Refresh(CancellationToken ct)
    {
        if (!Request.Cookies.TryGetValue(RefreshCookieName, out var rawRefresh) || string.IsNullOrWhiteSpace(rawRefresh))
            throw new UnauthorizedDomainException("Refresh session missing.", "refresh_missing");

        var hash = _tokenService.HashToken(rawRefresh);
        var tokenEntity = await _db.RefreshTokens
            .Include(t => t.User)
            .FirstOrDefaultAsync(t => t.TokenHash == hash, ct);

        if (tokenEntity is null || !tokenEntity.IsActive || !tokenEntity.User.IsActive)
            throw new UnauthorizedDomainException("Refresh session expired or revoked.", "refresh_invalid");

        // Rotate refresh token
        var newRaw = _tokenService.GenerateRefreshTokenRaw();
        var newHash = _tokenService.HashToken(newRaw);
        tokenEntity.RevokedAtUtc = DateTime.UtcNow;
        tokenEntity.ReplacedByTokenHash = newHash;

        var days = int.TryParse(_config["Jwt:RefreshTokenDays"], out var d) ? d : 14;
        _db.RefreshTokens.Add(new RefreshToken
        {
            UserId = tokenEntity.UserId,
            TokenHash = newHash,
            ExpiresAtUtc = DateTime.UtcNow.AddDays(days),
            CreatedByIp = HttpContext.Connection.RemoteIpAddress?.ToString()
        });
        await _db.SaveChangesAsync(ct);

        SetRefreshCookie(newRaw, days);

        var roles = (await _userManager.GetRolesAsync(tokenEntity.User)).ToList();
        var (accessToken, exp) = _tokenService.GenerateAccessToken(tokenEntity.User, roles);

        return Ok(ApiResponse<AuthResponseDto>.Ok(new AuthResponseDto(
            tokenEntity.User.Id,
            tokenEntity.User.FullName,
            tokenEntity.User.Email ?? string.Empty,
            tokenEntity.User.PhoneNumber,
            roles,
            accessToken,
            exp
        )));
    }

    [HttpPost("logout")]
    public async Task<ActionResult<ApiResponse<string>>> Logout(CancellationToken ct)
    {
        if (Request.Cookies.TryGetValue(RefreshCookieName, out var rawRefresh) && !string.IsNullOrWhiteSpace(rawRefresh))
        {
            var hash = _tokenService.HashToken(rawRefresh);
            var existing = await _db.RefreshTokens.FirstOrDefaultAsync(t => t.TokenHash == hash, ct);
            if (existing is not null && !existing.IsRevoked)
            {
                existing.RevokedAtUtc = DateTime.UtcNow;
                await _db.SaveChangesAsync(ct);
            }
        }

        Response.Cookies.Delete(RefreshCookieName, new CookieOptions
        {
            HttpOnly = true,
            Secure = !_env.IsDevelopment(),
            SameSite = _env.IsDevelopment() ? SameSiteMode.Lax : SameSiteMode.None,
            Path = "/api/v1/auth"
        });
        return Ok(ApiResponse<string>.Ok("logged_out", "Logged out successfully."));
    }

    [HttpPost("forgot-password")]
    public async Task<ActionResult<ApiResponse<ForgotPasswordResponseDto>>> ForgotPassword([FromBody] ForgotPasswordRequestDto request, CancellationToken ct)
    {
        var normalizedEmail = (request.Email ?? string.Empty).Trim().ToLowerInvariant();
        if (string.IsNullOrWhiteSpace(normalizedEmail))
            throw new DomainException("Please enter your email address.", "email_required");

        var user = await _userManager.FindByEmailAsync(normalizedEmail);
        if (user is not null && user.IsActive)
        {
            var existingRaw = await _userManager.GetAuthenticationTokenAsync(user, OtpLoginProvider, OtpTokenName);
            var existingOtp = TryDeserializeOtp(existingRaw);

            if (existingOtp is not null && existingOtp.ExpiresAtUtc > DateTime.UtcNow)
            {
                var elapsed = (DateTime.UtcNow - existingOtp.SentAtUtc).TotalSeconds;
                if (elapsed < OtpResendCooldownSeconds)
                {
                    // Return the same generic 200 response to avoid disclosing whether an account exists.
                    return Ok(ApiResponse<ForgotPasswordResponseDto>.Ok(
                        new ForgotPasswordResponseDto("sent", _emailService.IsConfigured, OtpExpiryMinutes),
                        _emailService.IsConfigured
                            ? "If an account exists for this email, a 6-digit OTP has been sent."
                            : "OTP generated. Configure SMTP in .env to deliver real emails (check API console log in Development)."));
                }
            }

            var otp = RandomNumberGenerator.GetInt32(100000, 1000000).ToString();
            var salt = Convert.ToBase64String(RandomNumberGenerator.GetBytes(16));
            var hash = ComputeOtpHash(otp, salt);

            var payload = new StoredOtpPayload(
                Hash: hash,
                Salt: salt,
                ExpiresAtUtc: DateTime.UtcNow.AddMinutes(OtpExpiryMinutes),
                SentAtUtc: DateTime.UtcNow,
                Attempts: 0
            );

            await _userManager.SetAuthenticationTokenAsync(
                user,
                OtpLoginProvider,
                OtpTokenName,
                JsonSerializer.Serialize(payload));

            var htmlBody = $"""
                <div style="font-family:'Segoe UI',Arial,sans-serif;max-width:520px;margin:0 auto;padding:24px;background:#FCF9F2;border:1px solid #E5DFD2;border-radius:12px;color:#202B23;">
                  <h2 style="color:#0B3825;margin:0 0 8px;">Moksha Harvest</h2>
                  <p style="font-size:12px;letter-spacing:2px;color:#C89B3C;margin:0 0 20px;text-transform:uppercase;">Pure • Natural • Authentic</p>
                  <p style="font-size:14px;margin:0 0 12px;">Hello {System.Net.WebUtility.HtmlEncode(user.FullName)},</p>
                  <p style="font-size:14px;margin:0 0 16px;">Use the 6-digit verification code (OTP) below to reset your password:</p>
                  <div style="background:#FFFFFF;border:1px solid #C89B3C;border-radius:10px;padding:16px;text-align:center;margin:0 0 16px;">
                    <span style="font-size:32px;font-weight:700;letter-spacing:8px;color:#0B3825;">{otp}</span>
                  </div>
                  <p style="font-size:13px;color:#68736B;margin:0 0 8px;">This code expires in <strong>{OtpExpiryMinutes} minutes</strong>.</p>
                  <p style="font-size:12px;color:#68736B;margin:0;">If you did not request a password reset, you can safely ignore this email.</p>
                </div>
                """;

            await _emailService.SendEmailAsync(
                user.Email!,
                "Your Moksha Harvest Password Reset OTP",
                htmlBody,
                null, user.Id, ct);

            if (!_emailService.IsConfigured && _env.IsDevelopment())
            {
                _logger.LogInformation("[DEV EMAIL OTP] Password reset OTP for {Email}: {Otp} (expires in {Minutes} min)",
                    user.Email, otp, OtpExpiryMinutes);
            }
        }

        return Ok(ApiResponse<ForgotPasswordResponseDto>.Ok(
            new ForgotPasswordResponseDto("sent", _emailService.IsConfigured, OtpExpiryMinutes),
            _emailService.IsConfigured
                ? "If an account exists for this email, a 6-digit OTP has been sent."
                : "OTP generated. Configure SMTP in .env to deliver real emails (check API console log in Development)."));
    }

    [HttpPost("verify-reset-otp")]
    public async Task<ActionResult<ApiResponse<string>>> VerifyResetOtp([FromBody] VerifyResetOtpRequestDto request)
    {
        var user = await _userManager.FindByEmailAsync((request.Email ?? string.Empty).Trim());
        if (user is null || !user.IsActive)
            throw new UnauthorizedDomainException("Invalid or expired OTP.", "otp_invalid");

        await ValidateOtpOrThrowAsync(user, request.Otp);
        return Ok(ApiResponse<string>.Ok("verified", "OTP verified. You can now set a new password."));
    }

    [HttpPost("reset-password-otp")]
    public async Task<ActionResult<ApiResponse<string>>> ResetPasswordWithOtp([FromBody] ResetPasswordWithOtpRequestDto request, CancellationToken ct)
    {
        if (string.IsNullOrWhiteSpace(request.NewPassword) || request.NewPassword.Length < 8)
            throw new DomainException("Password must be at least 8 characters long.", "weak_password");

        var user = await _userManager.FindByEmailAsync((request.Email ?? string.Empty).Trim());
        if (user is null || !user.IsActive)
            throw new UnauthorizedDomainException("Invalid or expired OTP.", "otp_invalid");

        await ValidateOtpOrThrowAsync(user, request.Otp);

        IdentityResult resetResult;
        if (await _userManager.HasPasswordAsync(user))
        {
            var identityToken = await _userManager.GeneratePasswordResetTokenAsync(user);
            resetResult = await _userManager.ResetPasswordAsync(user, identityToken, request.NewPassword);
        }
        else
        {
            // Google-only user setting a password for the first time
            resetResult = await _userManager.AddPasswordAsync(user, request.NewPassword);
        }

        if (!resetResult.Succeeded)
        {
            return BadRequest(ApiResponse<string>.Fail("Password reset failed.", resetResult.Errors.Select(e => e.Description).ToList()));
        }

        // Consume OTP and revoke existing refresh tokens for security
        await _userManager.RemoveAuthenticationTokenAsync(user, OtpLoginProvider, OtpTokenName);
        var activeTokens = await _db.RefreshTokens
            .Where(t => t.UserId == user.Id && t.RevokedAtUtc == null)
            .ToListAsync(ct);
        foreach (var rt in activeTokens)
            rt.RevokedAtUtc = DateTime.UtcNow;
        await _db.SaveChangesAsync(ct);

        return Ok(ApiResponse<string>.Ok("reset", "Password updated successfully. Please sign in with your new password."));
    }

    private async Task ValidateOtpOrThrowAsync(ApplicationUser user, string? rawOtp)
    {
        var otp = (rawOtp ?? string.Empty).Trim();
        if (otp.Length != 6 || !otp.All(char.IsDigit))
            throw new UnauthorizedDomainException("Please enter a valid 6-digit OTP.", "otp_invalid");

        var storedRaw = await _userManager.GetAuthenticationTokenAsync(user, OtpLoginProvider, OtpTokenName);
        var stored = TryDeserializeOtp(storedRaw)
            ?? throw new UnauthorizedDomainException("No active OTP found. Please request a new OTP.", "otp_expired");

        if (stored.ExpiresAtUtc <= DateTime.UtcNow)
        {
            await _userManager.RemoveAuthenticationTokenAsync(user, OtpLoginProvider, OtpTokenName);
            throw new UnauthorizedDomainException("This OTP has expired. Please request a new one.", "otp_expired");
        }

        if (stored.Attempts >= OtpMaxAttempts)
        {
            await _userManager.RemoveAuthenticationTokenAsync(user, OtpLoginProvider, OtpTokenName);
            throw new UnauthorizedDomainException("Too many invalid attempts. Please request a new OTP.", "otp_locked");
        }

        var expectedHash = ComputeOtpHash(otp, stored.Salt);
        var isValid = CryptographicOperations.FixedTimeEquals(
            Encoding.UTF8.GetBytes(expectedHash),
            Encoding.UTF8.GetBytes(stored.Hash));

        if (!isValid)
        {
            var updated = stored with { Attempts = stored.Attempts + 1 };
            await _userManager.SetAuthenticationTokenAsync(
                user,
                OtpLoginProvider,
                OtpTokenName,
                JsonSerializer.Serialize(updated));

            var remaining = Math.Max(0, OtpMaxAttempts - updated.Attempts);
            if (remaining == 0)
            {
                await _userManager.RemoveAuthenticationTokenAsync(user, OtpLoginProvider, OtpTokenName);
                throw new UnauthorizedDomainException("Too many invalid attempts. Please request a new OTP.", "otp_locked");
            }

            throw new UnauthorizedDomainException($"Invalid OTP. {remaining} attempt(s) remaining.", "otp_invalid");
        }
    }

    private static string ComputeOtpHash(string otp, string salt)
    {
        var bytes = SHA256.HashData(Encoding.UTF8.GetBytes($"{salt}:{otp}"));
        return Convert.ToHexString(bytes).ToLowerInvariant();
    }

    private static StoredOtpPayload? TryDeserializeOtp(string? raw)
    {
        if (string.IsNullOrWhiteSpace(raw)) return null;
        try { return JsonSerializer.Deserialize<StoredOtpPayload>(raw); }
        catch { return null; }
    }

    [HttpPost("reset-password")]
    public async Task<ActionResult<ApiResponse<string>>> ResetPassword([FromBody] ResetPasswordRequestDto request, CancellationToken ct)
    {
        var user = await _userManager.FindByEmailAsync((request.Email ?? string.Empty).Trim());
        if (user is null || !user.IsActive)
        {
            return BadRequest(ApiResponse<string>.Fail("Invalid or expired password reset link."));
        }

        var decodedToken = Uri.UnescapeDataString(request.Token);
        var result = await _userManager.ResetPasswordAsync(user, decodedToken, request.NewPassword);
        if (!result.Succeeded)
        {
            return BadRequest(ApiResponse<string>.Fail("Password reset failed.", result.Errors.Select(e => e.Description).ToList()));
        }

        var activeTokens = await _db.RefreshTokens
            .Where(t => t.UserId == user.Id && t.RevokedAtUtc == null)
            .ToListAsync(ct);
        foreach (var rt in activeTokens)
            rt.RevokedAtUtc = DateTime.UtcNow;
        await _db.SaveChangesAsync(ct);

        return Ok(ApiResponse<string>.Ok("reset", "Password updated successfully. Please sign in."));
    }

    [Authorize]
    [HttpPost("change-password")]
    public async Task<ActionResult<ApiResponse<string>>> ChangePassword([FromBody] ChangePasswordRequestDto request, CancellationToken ct)
    {
        if (!CurrentUserId.HasValue) throw new UnauthorizedDomainException("Not authenticated.");
        var user = await _userManager.FindByIdAsync(CurrentUserId.Value.ToString())
            ?? throw new NotFoundException("User not found.");

        var result = await _userManager.ChangePasswordAsync(user, request.CurrentPassword, request.NewPassword);
        if (!result.Succeeded)
        {
            return BadRequest(ApiResponse<string>.Fail("Unable to change password.", result.Errors.Select(e => e.Description).ToList()));
        }

        var activeTokens = await _db.RefreshTokens
            .Where(t => t.UserId == user.Id && t.RevokedAtUtc == null)
            .ToListAsync(ct);
        foreach (var rt in activeTokens)
            rt.RevokedAtUtc = DateTime.UtcNow;
        await _db.SaveChangesAsync(ct);

        return Ok(ApiResponse<string>.Ok("changed", "Password changed successfully. Please sign in again on other devices."));
    }

    private async Task<AuthResponseDto> IssueSessionTokensAsync(ApplicationUser user, CancellationToken ct)
    {
        var roles = (await _userManager.GetRolesAsync(user)).ToList();
        var (accessToken, expires) = _tokenService.GenerateAccessToken(user, roles);
        var rawRefresh = _tokenService.GenerateRefreshTokenRaw();
        var hash = _tokenService.HashToken(rawRefresh);
        var days = int.TryParse(_config["Jwt:RefreshTokenDays"], out var d) ? d : 14;

        _db.RefreshTokens.Add(new RefreshToken
        {
            UserId = user.Id,
            TokenHash = hash,
            ExpiresAtUtc = DateTime.UtcNow.AddDays(days),
            CreatedByIp = HttpContext.Connection.RemoteIpAddress?.ToString()
        });
        await _db.SaveChangesAsync(ct);

        SetRefreshCookie(rawRefresh, days);

        return new AuthResponseDto(
            user.Id,
            user.FullName,
            user.Email ?? string.Empty,
            user.PhoneNumber,
            roles,
            accessToken,
            expires
        );
    }

    private void SetRefreshCookie(string rawToken, int days)
    {
        Response.Cookies.Append(RefreshCookieName, rawToken, new CookieOptions
        {
            HttpOnly = true,
            Secure = !_env.IsDevelopment(),
            SameSite = _env.IsDevelopment() ? SameSiteMode.Lax : SameSiteMode.None,
            Expires = DateTimeOffset.UtcNow.AddDays(days),
            Path = "/api/v1/auth"
        });
    }
}
