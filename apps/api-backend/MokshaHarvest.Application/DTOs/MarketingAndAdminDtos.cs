namespace MokshaHarvest.Application.DTOs;

public record CouponValidationResponseDto(
    bool IsValid,
    string Code,
    string Message,
    decimal DiscountAmount
);

public record CreateReviewRequestDto(
    Guid ProductId,
    string ReviewerName,
    int Rating,
    string Title,
    string Comment
);

public record BulkOrderEnquiryRequestDto(
    string FullName,
    string? BusinessName,
    string MobileNumber,
    string Email,
    string CityState,
    string ProductsRequired,
    string EstimatedQuantity,
    string? Message
);

public record ContactEnquiryRequestDto(
    string FullName,
    string Email,
    string? Phone,
    string Subject,
    string Message
);

public record NewsletterSubscribeRequestDto(
    string Email,
    string? Name,
    bool MarketingConsentGiven,
    string ConsentSource = "WebsiteFooter"
);

public record BannerDto(
    Guid Id,
    string Title,
    string Subtitle,
    string ImageUrl,
    string? MobileImageUrl,
    string CtaText,
    string CtaLink,
    string Placement,
    int DisplayOrder,
    bool IsActive
);

public record PublicStoreSettingsDto(
    string BrandName,
    string Tagline,
    string BrandMessage,
    string WhatsAppNumber,
    string InstagramHandle,
    string InstagramUrl,
    string? BusinessAddress,
    string? SupportEmail,
    string? FssaiLicenseNumber,
    string? Gstin,
    string? ManufacturerDetails,
    IReadOnlyList<string> Announcements,
    bool CodEnabled,
    decimal DefaultFreeShippingThreshold
);

public record AdminDashboardDto(
    decimal TotalRevenue,
    int TotalOrders,
    int TodayOrders,
    int TotalCustomers,
    int PendingOrders,
    int DeliveredOrders,
    int LowStockProductsCount,
    int OutOfStockProductsCount,
    IReadOnlyList<SalesTrendPointDto> SalesTrend,
    IReadOnlyList<BestSellerMetricDto> BestSellingProducts,
    IReadOnlyList<OrderSummaryDto> RecentOrders,
    IReadOnlyList<CategorySalesMetricDto> CategorySales,
    IReadOnlyList<PaymentDistributionDto> PaymentMethodDistribution
);

public record SalesTrendPointDto(string DateLabel, decimal Revenue, int OrdersCount);
public record BestSellerMetricDto(Guid ProductId, string ProductName, int UnitsSold, decimal Revenue);
public record CategorySalesMetricDto(string CategoryName, decimal Revenue, int UnitsSold);
public record PaymentDistributionDto(string PaymentMethod, int OrderCount, decimal TotalAmount);

public record AdminUpsertProductDto(
    Guid CategoryId,
    string Name,
    string Slug,
    string ShortDescription,
    string Description,
    string? HowToUse,
    string? StorageInstructions,
    string? ShelfLife,
    string? ManufacturerDetails,
    bool IsVegetarian,
    bool IsFeatured,
    bool IsBestSeller,
    bool IsActive,
    bool IsDraft,
    string? MetaTitle,
    string? MetaDescription,
    string ComplianceReviewStatus,
    string? ComplianceNotes,
    IReadOnlyList<AdminUpsertVariantDto> Variants,
    IReadOnlyList<AdminUpsertIngredientDto> Ingredients,
    IReadOnlyList<AdminUpsertNutritionDto> NutritionFacts,
    IReadOnlyList<AdminUpsertAllergenDto> Allergens,
    IReadOnlyList<AdminUpsertProductImageDto>? Images = null
);

public record AdminUpsertProductImageDto(
    string ImageUrl,
    string AltText,
    string ImageType = "FrontPackaging",
    bool IsPrimary = false,
    int DisplayOrder = 1,
    bool IsClientApproved = false
);

public record AdminUpsertVariantDto(
    Guid? Id,
    string Sku,
    decimal Weight,
    string WeightUnit,
    string VariantLabel,
    string PackagingType,
    decimal Mrp,
    decimal SellingPrice,
    decimal TaxRatePercent,
    string? HsnCode,
    string? ImageUrl,
    bool IsActive,
    int LowStockThreshold,
    bool IsDemoPrice,
    int InitialStock
);

public record AdminUpsertIngredientDto(string Name, string? PercentageOrNote, int DisplayOrder, bool IsPrimaryIngredient);
public record AdminUpsertNutritionDto(string ServingSize, string NutrientName, string Value, string? Unit, string? DailyValuePercent, bool IsVerifiedByClient);
public record AdminUpsertAllergenDto(string AllergenName, string? SeverityNote, bool IsMayContain);

public record AdminAdjustInventoryDto(
    Guid ProductVariantId,
    string TransactionType,
    int QuantityDelta,
    string? BatchNumber,
    DateOnly? ManufacturingDate,
    DateOnly? ExpiryDate,
    string? Notes
);

public record AdminUpdateOrderStatusDto(
    string NewStatus,
    string? Notes,
    string? CourierName = null,
    string? TrackingNumber = null,
    string? TrackingUrl = null
);

public record AdminProcessRefundDto(decimal Amount, string Reason);

public record AdminUpsertCouponDto(
    string Code,
    string Description,
    string DiscountType,
    decimal DiscountValue,
    decimal MinimumOrderAmount,
    decimal? MaxDiscountAmount,
    int? UsageLimitTotal,
    int? UsageLimitPerUser,
    DateTime StartsAtUtc,
    DateTime EndsAtUtc,
    Guid? ApplicableCategoryId,
    Guid? ApplicableProductId,
    bool IsActive
);

public record AdminSettingUpdateDto(string Key, string Value, string Group, bool IsPublic);
