using MokshaHarvest.Application.Common;
using MokshaHarvest.Application.DTOs;
using MokshaHarvest.Domain.Entities;

namespace MokshaHarvest.Application.Interfaces;

public interface ITokenService
{
    (string Token, DateTime ExpiresAtUtc) GenerateAccessToken(ApplicationUser user, IReadOnlyList<string> roles);
    string GenerateRefreshTokenRaw();
    string HashToken(string rawToken);
}

public record GoogleUserPayload(string Subject, string Email, string FullName, bool EmailVerified, string? PictureUrl);

public interface IGoogleAuthService
{
    bool IsConfigured { get; }
    string ClientId { get; }
    Task<GoogleUserPayload> VerifyIdTokenAsync(string idToken, CancellationToken ct = default);
}

public interface IPaymentGatewayService
{
    bool IsConfigured { get; }
    string PublicKeyId { get; }
    Task<RazorpayOrderCreateResult> CreateOrderAsync(decimal amountInInr, string receiptNumber, string currency = "INR", CancellationToken ct = default);
    bool VerifyPaymentSignature(string razorpayOrderId, string razorpayPaymentId, string razorpaySignature);
    bool VerifyWebhookSignature(string payload, string signatureHeader);
    Task<RazorpayRefundResult> CreateRefundAsync(string razorpayPaymentId, decimal amountInInr, string reason, CancellationToken ct = default);
}

public record RazorpayOrderCreateResult(bool Success, string GatewayOrderId, bool IsSimulated, string? ErrorMessage = null);
public record RazorpayRefundResult(bool Success, string GatewayRefundId, bool IsSimulated, string? ErrorMessage = null);

public interface IWhatsAppService
{
    bool IsConfigured { get; }
    Task SendTemplateNotificationAsync(Guid? orderId, string phoneNumber, string templateName, Dictionary<string, string> parameters, CancellationToken ct = default);
    bool VerifyWebhookSignature(string payload, string signatureHeader);
}

public interface IEmailService
{
    bool IsConfigured { get; }
    Task SendEmailAsync(string toEmail, string subject, string htmlBody, Guid? orderId = null, Guid? userId = null, CancellationToken ct = default);
}

public interface IFileStorageService
{
    Task<string> SaveImageAsync(Stream fileStream, string fileName, string contentType, string folder, CancellationToken ct = default);
}

public interface ICatalogueCacheInvalidator
{
    Task InvalidateAllAsync(CancellationToken ct = default);
    Task InvalidateProductAsync(string? slug = null, CancellationToken ct = default);
    Task InvalidateBannersAsync(CancellationToken ct = default);
    Task InvalidateSettingsAsync(CancellationToken ct = default);
}

public interface ICatalogueService
{
    Task<IReadOnlyList<CategoryDto>> GetCategoriesAsync(CancellationToken ct = default);
    Task<PagedResult<ProductSummaryDto>> GetProductsAsync(ProductFilterQuery query, CancellationToken ct = default);
    Task<ProductDetailDto> GetProductBySlugAsync(string slug, CancellationToken ct = default);
    Task<IReadOnlyList<ProductSummaryDto>> SearchSuggestionsAsync(string term, CancellationToken ct = default);
}

public interface ICartService
{
    Task<CartDto> GetCartAsync(Guid? userId, string? guestToken, CancellationToken ct = default);
    Task<CartDto> AddItemAsync(Guid? userId, AddToCartRequestDto request, CancellationToken ct = default);
    Task<CartDto> UpdateItemQuantityAsync(Guid? userId, Guid itemId, UpdateCartItemRequestDto request, CancellationToken ct = default);
    Task<CartDto> RemoveItemAsync(Guid? userId, Guid itemId, string? guestToken, CancellationToken ct = default);
    Task<CartDto> ApplyCouponAsync(Guid? userId, ApplyCouponRequestDto request, CancellationToken ct = default);
    Task<CartDto> RemoveCouponAsync(Guid? userId, string? guestToken, CancellationToken ct = default);
    Task MergeGuestCartAsync(Guid userId, string guestToken, CancellationToken ct = default);
}

public interface IWishlistService
{
    Task<WishlistDto> GetWishlistAsync(Guid? userId, string? guestToken, CancellationToken ct = default);
    Task<WishlistDto> AddItemAsync(Guid? userId, AddWishlistItemDto request, CancellationToken ct = default);
    Task<WishlistDto> RemoveItemAsync(Guid? userId, Guid itemId, string? guestToken, CancellationToken ct = default);
    Task MergeGuestWishlistAsync(Guid userId, string guestToken, CancellationToken ct = default);
}

public interface ICheckoutAndOrderService
{
    Task<ShippingCheckResponseDto> CheckShippingAsync(ShippingCheckRequestDto request, CancellationToken ct = default);
    Task<CheckoutSummaryDto> ValidateCheckoutAsync(Guid? userId, CheckoutValidateRequestDto request, CancellationToken ct = default);
    Task<PlaceOrderResponseDto> PlaceOrderAsync(Guid? userId, PlaceOrderRequestDto request, CancellationToken ct = default);
    Task<PlaceOrderResponseDto> CreatePaymentOrderForExistingOrderAsync(Guid? userId, Guid orderId, string? guestEmail, CancellationToken ct = default);
    Task<OrderDetailDto> VerifyPaymentAsync(VerifyPaymentRequestDto request, CancellationToken ct = default);
    Task ProcessRazorpayWebhookAsync(string rawPayload, string signatureHeader, CancellationToken ct = default);
    Task<IReadOnlyList<OrderSummaryDto>> GetUserOrdersAsync(Guid userId, CancellationToken ct = default);
    Task<OrderDetailDto> GetOrderDetailAsync(Guid orderId, Guid? userId, bool isAdmin, string? guestOrderNumber = null, CancellationToken ct = default);
    Task<OrderDetailDto> TrackOrderByNumberAsync(string orderNumber, string? emailOrPhone = null, Guid? userId = null, bool isAdmin = false, CancellationToken ct = default);
    Task<OrderDetailDto> CancelOrderAsync(Guid orderId, Guid? userId, bool isAdmin, CancelOrderRequestDto request, CancellationToken ct = default);
    Task<string> GenerateInvoiceHtmlAsync(Guid orderId, Guid? userId, bool isAdmin, string? guestOrderNumber = null, CancellationToken ct = default);
    Task<int> ReleaseExpiredReservationsAsync(CancellationToken ct = default);
}
