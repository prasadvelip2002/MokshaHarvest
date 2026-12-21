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
    private readonly UserManager<ApplicationUser> _userManager;
    private readonly SignInManager<ApplicationUser> _signInManager;
    private readonly IAppDbContext _db;
    private readonly ITokenService _tokenService;
    private readonly ICartService _cartService;
    private readonly IWishlistService _wishlistService;
    private readonly IEmailService _emailService;
    private readonly IConfiguration _config;
    private readonly IHostEnvironment _env;

    public AuthController(
        UserManager<ApplicationUser> userManager,
        SignInManager<ApplicationUser> signInManager,
        IAppDbContext db,
        ITokenService tokenService,
        ICartService cartService,
        IWishlistService wishlistService,
        IEmailService emailService,
        IConfiguration config,
        IHostEnvironment env)
    {
        _userManager = userManager;
        _signInManager = signInManager;
        _db = db;
        _tokenService = tokenService;
        _cartService = cartService;
        _wishlistService = wishlistService;
        _emailService = emailService;
        _config = config;
        _env = env;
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
    public async Task<ActionResult<ApiResponse<string>>> ForgotPassword([FromBody] ForgotPasswordRequestDto request, CancellationToken ct)
    {
        var user = await _userManager.FindByEmailAsync(request.Email.Trim());
        if (user is not null && user.IsActive)
        {
            var token = await _userManager.GeneratePasswordResetTokenAsync(user);
            var encoded = Uri.EscapeDataString(token);
            await _emailService.SendEmailAsync(
                user.Email!,
                "Reset Your Moksha Harvest Password",
                $"<p>Use this reset token on the Reset Password page: <code>{System.Net.WebUtility.HtmlEncode(encoded)}</code></p>",
                null, user.Id, ct);
        }

        return Ok(ApiResponse<string>.Ok("sent", "If an account exists for this email, password reset instructions have been sent."));
    }

    [HttpPost("reset-password")]
    public async Task<ActionResult<ApiResponse<string>>> ResetPassword([FromBody] ResetPasswordRequestDto request)
    {
        var user = await _userManager.FindByEmailAsync(request.Email.Trim())
            ?? throw new NotFoundException("Account not found.", "user_not_found");

        var decodedToken = Uri.UnescapeDataString(request.Token);
        var result = await _userManager.ResetPasswordAsync(user, decodedToken, request.NewPassword);
        if (!result.Succeeded)
        {
            return BadRequest(ApiResponse<string>.Fail("Password reset failed.", result.Errors.Select(e => e.Description).ToList()));
        }

        return Ok(ApiResponse<string>.Ok("reset", "Password updated successfully. Please sign in."));
    }

    [Authorize]
    [HttpPost("change-password")]
    public async Task<ActionResult<ApiResponse<string>>> ChangePassword([FromBody] ChangePasswordRequestDto request)
    {
        if (!CurrentUserId.HasValue) throw new UnauthorizedDomainException("Not authenticated.");
        var user = await _userManager.FindByIdAsync(CurrentUserId.Value.ToString())
            ?? throw new NotFoundException("User not found.");

        var result = await _userManager.ChangePasswordAsync(user, request.CurrentPassword, request.NewPassword);
        if (!result.Succeeded)
        {
            return BadRequest(ApiResponse<string>.Fail("Unable to change password.", result.Errors.Select(e => e.Description).ToList()));
        }

        return Ok(ApiResponse<string>.Ok("changed", "Password changed successfully."));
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
