namespace MokshaHarvest.Application.DTOs;

public record CartItemDto(
    Guid Id,
    Guid ProductId,
    Guid ProductVariantId,
    string ProductName,
    string ProductSlug,
    string VariantLabel,
    string PackagingType,
    string Sku,
    string ImageUrl,
    int Quantity,
    decimal UnitMrp,
    decimal UnitPrice,
    decimal TaxRatePercent,
    decimal TaxAmount,
    decimal LineTotal,
    int AvailableStock,
    bool IsInStock
);

public record CartDto(
    Guid Id,
    string? AppliedCouponCode,
    decimal Subtotal,
    decimal DiscountAmount,
    decimal TaxAmount,
    decimal ShippingEstimate,
    decimal TotalAmount,
    int TotalItems,
    IReadOnlyList<CartItemDto> Items
);

public record AddToCartRequestDto(Guid ProductVariantId, int Quantity = 1, string? GuestToken = null);

public record UpdateCartItemRequestDto(int Quantity, string? GuestToken = null);

public record ApplyCouponRequestDto(string CouponCode, string? GuestToken = null);

public record WishlistItemDto(
    Guid Id,
    Guid ProductId,
    string ProductName,
    string ProductSlug,
    string CategoryName,
    string ImageUrl,
    Guid? PreferredVariantId,
    string? PreferredVariantLabel,
    decimal Price,
    decimal? Mrp,
    bool IsInStock
);

public record WishlistDto(Guid Id, IReadOnlyList<WishlistItemDto> Items);

public record AddWishlistItemDto(Guid ProductId, Guid? PreferredVariantId = null, string? GuestToken = null);

public record ShippingCheckRequestDto(string PinCode, string? State = null, decimal OrderSubtotal = 0, decimal TotalWeightKg = 0.5m);

public record ShippingCheckResponseDto(
    bool IsServiceable,
    bool IsCodAvailable,
    decimal ShippingCharge,
    decimal? FreeShippingThreshold,
    int EstimatedDaysMin,
    int EstimatedDaysMax,
    string ZoneName,
    string Message
);

public record CheckoutValidateRequestDto(
    string PinCode,
    string State,
    string? CouponCode = null,
    string PaymentMethod = "Razorpay",
    string? GuestToken = null
);

public record CheckoutSummaryDto(
    bool IsValid,
    IReadOnlyList<string> Warnings,
    decimal Subtotal,
    decimal DiscountAmount,
    decimal TaxAmount,
    decimal ShippingAmount,
    decimal TotalAmount,
    string? AppliedCouponCode,
    bool IsCodAvailable,
    int EstimatedDaysMin,
    int EstimatedDaysMax
);

public record PlaceOrderRequestDto(
    UpsertAddressDto ShippingAddress,
    UpsertAddressDto? BillingAddress,
    bool SameAsShipping,
    string PaymentMethod,
    string? CouponCode = null,
    string? CustomerNotes = null,
    bool WhatsAppOptIn = false,
    string? GuestToken = null
);

public record PlaceOrderResponseDto(
    Guid OrderId,
    string OrderNumber,
    string OrderStatus,
    string PaymentStatus,
    string PaymentMethod,
    decimal TotalAmount,
    string Currency,
    string? RazorpayOrderId,
    string? RazorpayKeyId
);

public record CreatePaymentOrderRequestDto(Guid OrderId);

public record VerifyPaymentRequestDto(
    Guid OrderId,
    string RazorpayOrderId,
    string RazorpayPaymentId,
    string RazorpaySignature
);

public record OrderItemDto(
    Guid Id,
    Guid ProductId,
    Guid ProductVariantId,
    string ProductName,
    string VariantLabel,
    string Sku,
    string PackagingType,
    int Quantity,
    decimal UnitMrp,
    decimal UnitPrice,
    decimal TaxRatePercent,
    decimal TaxAmount,
    decimal LineTotalAmount
);

public record OrderStatusHistoryDto(
    string FromStatus,
    string ToStatus,
    string? Notes,
    string ChangedByName,
    DateTime CreatedAtUtc
);

public record ShipmentDto(
    string CourierName,
    string TrackingNumber,
    string? TrackingUrl,
    DateTime? ShippedAtUtc,
    DateTime? EstimatedDeliveryAtUtc,
    DateTime? DeliveredAtUtc
);

public record OrderDetailDto(
    Guid Id,
    string OrderNumber,
    string OrderStatus,
    string PaymentStatus,
    string PaymentMethod,
    string Currency,
    decimal SubtotalAmount,
    decimal DiscountAmount,
    decimal TaxAmount,
    decimal ShippingAmount,
    decimal TotalAmount,
    string? CouponCode,
    AddressDto ShippingAddress,
    AddressDto BillingAddress,
    string? CustomerNotes,
    string? CancellationReason,
    DateTime CreatedAtUtc,
    DateTime? ConfirmedAtUtc,
    DateTime? DeliveredAtUtc,
    IReadOnlyList<OrderItemDto> Items,
    IReadOnlyList<OrderStatusHistoryDto> StatusHistory,
    ShipmentDto? Shipment
);

public record OrderItemPreviewDto(
    Guid ProductId,
    Guid ProductVariantId,
    string ProductName,
    string ProductSlug,
    string VariantLabel,
    int Quantity,
    decimal LineTotalAmount,
    string? ImageUrl
);

public record OrderSummaryDto(
    Guid Id,
    string OrderNumber,
    string OrderStatus,
    string PaymentStatus,
    string PaymentMethod,
    decimal TotalAmount,
    int ItemCount,
    DateTime CreatedAtUtc,
    IReadOnlyList<OrderItemPreviewDto>? Items = null
);

public record CancelOrderRequestDto(string Reason);

public record ReturnRequestCreateDto(string Reason, string? Description);
