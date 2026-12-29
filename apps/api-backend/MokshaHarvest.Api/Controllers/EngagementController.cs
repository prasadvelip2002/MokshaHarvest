using FluentValidation;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.OutputCaching;
using Microsoft.AspNetCore.RateLimiting;
using Microsoft.EntityFrameworkCore;
using MokshaHarvest.Api.Services;
using MokshaHarvest.Application.Common;
using MokshaHarvest.Application.DTOs;
using MokshaHarvest.Application.Interfaces;
using MokshaHarvest.Application.Services;
using MokshaHarvest.Domain.Entities;
using MokshaHarvest.Domain.Exceptions;

namespace MokshaHarvest.Api.Controllers;

[Route("api/v1")]
public class EngagementController : BaseApiController
{
    private readonly IAppDbContext _db;
    private readonly IWhatsAppService _whatsApp;
    private readonly IConfiguration _config;
    private readonly CatalogueCacheService _cache;

    public EngagementController(IAppDbContext db, IWhatsAppService whatsApp, IConfiguration config, CatalogueCacheService cache)
    {
        _db = db;
        _whatsApp = whatsApp;
        _config = config;
        _cache = cache;
    }

    [HttpGet("reviews")]
    [OutputCache(PolicyName = "CatalogueList")]
    public async Task<ActionResult<ApiResponse<IReadOnlyList<ReviewDto>>>> GetApprovedReviews([FromQuery] Guid? productId, CancellationToken ct)
    {
        var cacheKey = $"reviews:{productId?.ToString() ?? "all"}";
        var reviews = await _cache.GetOrCreateAsync(
            cacheKey,
            CatalogueCacheService.CatalogueTag,
            TimeSpan.FromMinutes(3),
            async token =>
            {
                var query = _db.Reviews.AsNoTracking()
                    .Where(r => r.IsApproved && !r.IsDeleted);

                if (productId.HasValue)
                    query = query.Where(r => r.ProductId == productId.Value);

                return (IReadOnlyList<ReviewDto>)await query
                    .OrderByDescending(r => r.CreatedAtUtc)
                    .Take(20)
                    .Select(r => new ReviewDto(r.Id, r.ReviewerName, r.Rating, r.Title, r.Comment, r.IsVerifiedPurchase, r.AdminReply, r.CreatedAtUtc))
                    .ToListAsync(token);
            },
            ct);

        Response.Headers.CacheControl = "public, max-age=60, stale-while-revalidate=180";
        return Ok(ApiResponse<IReadOnlyList<ReviewDto>>.Ok(reviews));
    }

    [Authorize]
    [HttpPost("reviews")]
    public async Task<ActionResult<ApiResponse<string>>> SubmitReview(
        [FromBody] CreateReviewRequestDto request,
        [FromServices] IValidator<CreateReviewRequestDto> validator,
        CancellationToken ct)
    {
        await validator.ValidateAndThrowAsync(request, ct);
        if (!CurrentUserId.HasValue) throw new UnauthorizedDomainException("Please sign in to submit a review.");

        var productExists = await _db.Products.AnyAsync(p => p.Id == request.ProductId && !p.IsDeleted, ct);
        if (!productExists) throw new NotFoundException("Product not found.");

        var hasPurchased = await _db.Orders.AnyAsync(o =>
            o.UserId == CurrentUserId.Value &&
            o.OrderStatus == Domain.Enums.OrderStatus.Delivered &&
            o.Items.Any(i => i.ProductId == request.ProductId), ct);

        _db.Reviews.Add(new Review
        {
            ProductId = request.ProductId,
            UserId = CurrentUserId,
            ReviewerName = request.ReviewerName.Trim(),
            Rating = request.Rating,
            Title = request.Title.Trim(),
            Comment = request.Comment.Trim(),
            IsVerifiedPurchase = hasPurchased,
            IsApproved = false // Requires admin moderation so only genuine reviews are published
        });
        await _db.SaveChangesAsync(ct);

        return Ok(ApiResponse<string>.Ok("submitted", "Thank you! Your review has been submitted for verification."));
    }

    [HttpPost("coupons/validate")]
    public async Task<ActionResult<ApiResponse<CouponValidationResponseDto>>> ValidateCoupon(
        [FromBody] ApplyCouponRequestDto request,
        [FromServices] ICartService cartService,
        CancellationToken ct)
    {
        var code = request.CouponCode.Trim().ToUpperInvariant();
        var coupon = await _db.Coupons.AsNoTracking().FirstOrDefaultAsync(c => c.Code.ToUpper() == code && !c.IsDeleted, ct);
        if (coupon is null || !coupon.IsActive)
            return Ok(ApiResponse<CouponValidationResponseDto>.Ok(new CouponValidationResponseDto(false, code, "Invalid or inactive coupon code.", 0m)));

        var cart = await cartService.GetCartAsync(CurrentUserId, ResolveGuestToken(request.GuestToken), ct);
        if (cart.Subtotal < coupon.MinimumOrderAmount)
            return Ok(ApiResponse<CouponValidationResponseDto>.Ok(new CouponValidationResponseDto(false, code, $"Minimum order of ₹{coupon.MinimumOrderAmount:F0} required.", 0m)));

        var discount = coupon.DiscountType == Domain.Enums.DiscountType.Percentage
            ? Math.Round(cart.Subtotal * (coupon.DiscountValue / 100m), 2)
            : coupon.DiscountValue;
        if (coupon.MaxDiscountAmount.HasValue) discount = Math.Min(discount, coupon.MaxDiscountAmount.Value);

        return Ok(ApiResponse<CouponValidationResponseDto>.Ok(new CouponValidationResponseDto(true, coupon.Code, coupon.Description, discount)));
    }

    [HttpPost("bulk-enquiries")]
    [EnableRateLimiting("publicForms")]
    public async Task<ActionResult<ApiResponse<string>>> CreateBulkEnquiry(
        [FromBody] BulkOrderEnquiryRequestDto request,
        [FromServices] IValidator<BulkOrderEnquiryRequestDto> validator,
        CancellationToken ct)
    {
        await validator.ValidateAndThrowAsync(request, ct);
        _db.BulkOrderEnquiries.Add(new BulkOrderEnquiry
        {
            FullName = request.FullName.Trim(),
            BusinessName = request.BusinessName?.Trim(),
            MobileNumber = request.MobileNumber.Trim(),
            Email = request.Email.Trim(),
            CityState = request.CityState.Trim(),
            ProductsRequired = request.ProductsRequired.Trim(),
            EstimatedQuantity = request.EstimatedQuantity.Trim(),
            Message = request.Message?.Trim()
        });
        await _db.SaveChangesAsync(ct);

        return Ok(ApiResponse<string>.Ok("received", "Thank you! Our team will review your bulk enquiry and respond shortly."));
    }

    [HttpPost("contact")]
    [EnableRateLimiting("publicForms")]
    public async Task<ActionResult<ApiResponse<string>>> CreateContactEnquiry(
        [FromBody] ContactEnquiryRequestDto request,
        [FromServices] IValidator<ContactEnquiryRequestDto> validator,
        CancellationToken ct)
    {
        await validator.ValidateAndThrowAsync(request, ct);
        _db.ContactEnquiries.Add(new ContactEnquiry
        {
            FullName = request.FullName.Trim(),
            Email = request.Email.Trim(),
            Phone = request.Phone?.Trim(),
            Subject = request.Subject.Trim(),
            Message = request.Message.Trim()
        });
        await _db.SaveChangesAsync(ct);

        return Ok(ApiResponse<string>.Ok("received", "Thank you for contacting Moksha Harvest. We will get back to you soon."));
    }

    [HttpPost("newsletter")]
    [EnableRateLimiting("publicForms")]
    public async Task<ActionResult<ApiResponse<string>>> SubscribeNewsletter(
        [FromBody] NewsletterSubscribeRequestDto request,
        [FromServices] IValidator<NewsletterSubscribeRequestDto> validator,
        CancellationToken ct)
    {
        await validator.ValidateAndThrowAsync(request, ct);
        var email = request.Email.Trim().ToLowerInvariant();
        var existing = await _db.NewsletterSubscribers.FirstOrDefaultAsync(n => n.Email == email, ct);
        if (existing is not null)
        {
            existing.IsSubscribed = true;
            existing.MarketingConsentGiven = true;
            existing.ConsentTimestampUtc = DateTime.UtcNow;
            existing.UnsubscribedAtUtc = null;
        }
        else
        {
            _db.NewsletterSubscribers.Add(new NewsletterSubscriber
            {
                Email = email,
                Name = request.Name?.Trim(),
                MarketingConsentGiven = true,
                ConsentTimestampUtc = DateTime.UtcNow,
                ConsentSource = request.ConsentSource,
                IsSubscribed = true
            });
        }
        await _db.SaveChangesAsync(ct);
        return Ok(ApiResponse<string>.Ok("subscribed", "Thank you for subscribing to Moksha Harvest updates."));
    }

    // Meta WhatsApp Cloud API Webhook Verification
    [HttpGet("whatsapp/webhook")]
    public IActionResult VerifyWhatsAppWebhook(
        [FromQuery(Name = "hub.mode")] string mode,
        [FromQuery(Name = "hub.verify_token")] string verifyToken,
        [FromQuery(Name = "hub.challenge")] string challenge)
    {
        var expected = _config["WhatsApp:WebhookVerifyToken"];
        if (mode == "subscribe" && !string.IsNullOrWhiteSpace(expected) && verifyToken == expected)
            return Content(challenge, "text/plain");
        return Unauthorized();
    }

    [HttpPost("whatsapp/webhook")]
    public async Task<IActionResult> ReceiveWhatsAppWebhook(CancellationToken ct)
    {
        using var reader = new StreamReader(Request.Body);
        var raw = await reader.ReadToEndAsync(ct);
        var sig = Request.Headers["X-Hub-Signature-256"].FirstOrDefault() ?? string.Empty;

        if (!string.IsNullOrWhiteSpace(_config["WhatsApp:AppSecret"]) && !_whatsApp.VerifyWebhookSignature(raw, sig))
            return Unauthorized();

        _db.WhatsAppMessages.Add(new WhatsAppMessage
        {
            PhoneNumber = "webhook",
            TemplateName = "status_callback",
            Direction = "Inbound",
            DeliveryStatus = "Received",
            PayloadJson = raw
        });
        await _db.SaveChangesAsync(ct);
        return Ok();
    }
}
