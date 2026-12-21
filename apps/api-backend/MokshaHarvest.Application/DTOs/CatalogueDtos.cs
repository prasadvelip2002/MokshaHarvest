namespace MokshaHarvest.Application.DTOs;

public record CategoryDto(
    Guid Id,
    string Name,
    string Slug,
    string Description,
    string ImageUrl,
    int DisplayOrder,
    int ProductCount
);

public record ProductVariantDto(
    Guid Id,
    string Sku,
    decimal Weight,
    string WeightUnit,
    string VariantLabel,
    string PackagingType,
    decimal Mrp,
    decimal SellingPrice,
    decimal DiscountAmount,
    decimal DiscountPercent,
    decimal TaxRatePercent,
    string? HsnCode,
    string? ImageUrl,
    bool IsActive,
    int AvailableStock,
    int LowStockThreshold,
    bool IsInStock,
    bool IsLowStock,
    bool IsDemoPrice
);

public record ProductImageDto(
    Guid Id,
    string ImageUrl,
    string AltText,
    string ImageType,
    bool IsPrimary,
    int DisplayOrder,
    bool IsClientApproved
);

public record ProductIngredientDto(
    Guid Id,
    string Name,
    string? PercentageOrNote,
    int DisplayOrder,
    bool IsPrimaryIngredient
);

public record ProductNutritionDto(
    Guid Id,
    string ServingSize,
    string NutrientName,
    string Value,
    string? Unit,
    string? DailyValuePercent,
    bool IsVerifiedByClient
);

public record ProductAllergenDto(
    Guid Id,
    string AllergenName,
    string? SeverityNote,
    bool IsMayContain
);

public record ReviewDto(
    Guid Id,
    string ReviewerName,
    int Rating,
    string Title,
    string Comment,
    bool IsVerifiedPurchase,
    string? AdminReply,
    DateTime CreatedAtUtc
);

public record ProductSummaryDto(
    Guid Id,
    string Name,
    string Slug,
    string ShortDescription,
    string CategoryName,
    string CategorySlug,
    string PrimaryImageUrl,
    decimal StartingPrice,
    decimal? StartingMrp,
    bool IsFeatured,
    bool IsBestSeller,
    bool IsVegetarian,
    decimal AverageRating,
    int ReviewCount,
    bool IsInStock,
    IReadOnlyList<ProductVariantDto> Variants
);

public record ProductDetailDto(
    Guid Id,
    Guid CategoryId,
    string CategoryName,
    string CategorySlug,
    string Name,
    string Slug,
    string ShortDescription,
    string Description,
    string? HowToUse,
    string? StorageInstructions,
    string? ShelfLife,
    string? ManufacturerDetails,
    string CountryOfOrigin,
    bool IsVegetarian,
    bool IsFeatured,
    bool IsBestSeller,
    string? MetaTitle,
    string? MetaDescription,
    decimal AverageRating,
    int ReviewCount,
    string ComplianceReviewStatus,
    string? ComplianceNotes,
    IReadOnlyList<ProductVariantDto> Variants,
    IReadOnlyList<ProductImageDto> Images,
    IReadOnlyList<ProductIngredientDto> Ingredients,
    IReadOnlyList<ProductNutritionDto> NutritionFacts,
    IReadOnlyList<ProductAllergenDto> Allergens,
    IReadOnlyList<ReviewDto> Reviews,
    IReadOnlyList<ProductSummaryDto> RelatedProducts
);

public record ProductFilterQuery(
    string? Search = null,
    string? CategorySlug = null,
    decimal? MinPrice = null,
    decimal? MaxPrice = null,
    bool? InStockOnly = null,
    string? WeightLabel = null,
    string? PackagingType = null,
    string SortBy = "featured",
    int Page = 1,
    int PageSize = 12
);
