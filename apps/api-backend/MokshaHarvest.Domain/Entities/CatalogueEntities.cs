using MokshaHarvest.Domain.Common;
using MokshaHarvest.Domain.Enums;

namespace MokshaHarvest.Domain.Entities;

public class Category : BaseEntity
{
    public string Name { get; set; } = string.Empty;
    public string Slug { get; set; } = string.Empty;
    public string Description { get; set; } = string.Empty;
    public string ImageUrl { get; set; } = string.Empty;
    public int DisplayOrder { get; set; }
    public bool IsActive { get; set; } = true;
    public string? MetaTitle { get; set; }
    public string? MetaDescription { get; set; }
    public string? TranslatedNamesJson { get; set; }

    public ICollection<Product> Products { get; set; } = new List<Product>();
}

public class Product : BaseEntity
{
    public Guid CategoryId { get; set; }
    public Category Category { get; set; } = null!;

    public string Name { get; set; } = string.Empty;
    public string Slug { get; set; } = string.Empty;
    public string ShortDescription { get; set; } = string.Empty;
    public string Description { get; set; } = string.Empty;
    public string? HowToUse { get; set; }
    public string? StorageInstructions { get; set; }
    public string? ShelfLife { get; set; }
    public string? ManufacturerDetails { get; set; }
    public string CountryOfOrigin { get; set; } = "India";
    public bool IsVegetarian { get; set; } = true;
    public bool IsFeatured { get; set; }
    public bool IsBestSeller { get; set; }
    public bool IsActive { get; set; } = true;
    public bool IsDraft { get; set; }
    public string? MetaTitle { get; set; }
    public string? MetaDescription { get; set; }
    public decimal AverageRating { get; set; }
    public int ReviewCount { get; set; }
    public int TotalSoldCount { get; set; }
    public int DisplayOrder { get; set; }
    public string ComplianceReviewStatus { get; set; } = "PendingClientApproval";
    public string? ComplianceNotes { get; set; }
    public string? TranslatedContentJson { get; set; }

    public ICollection<ProductVariant> Variants { get; set; } = new List<ProductVariant>();
    public ICollection<ProductImage> Images { get; set; } = new List<ProductImage>();
    public ICollection<ProductIngredient> Ingredients { get; set; } = new List<ProductIngredient>();
    public ICollection<ProductNutrition> NutritionFacts { get; set; } = new List<ProductNutrition>();
    public ICollection<ProductAllergen> Allergens { get; set; } = new List<ProductAllergen>();
    public ICollection<Review> Reviews { get; set; } = new List<Review>();
}

public class ProductVariant : BaseEntity
{
    public Guid ProductId { get; set; }
    public Product Product { get; set; } = null!;

    public string Sku { get; set; } = string.Empty;
    public decimal Weight { get; set; }
    public WeightUnit WeightUnit { get; set; } = WeightUnit.G;
    public string VariantLabel { get; set; } = string.Empty;
    public PackagingType PackagingType { get; set; } = PackagingType.StandUpPouch;
    public decimal Mrp { get; set; }
    public decimal SellingPrice { get; set; }
    public decimal DiscountAmount => Math.Max(0, Mrp - SellingPrice);
    public decimal TaxRatePercent { get; set; } = 5m;
    public string? HsnCode { get; set; }
    public string? ImageUrl { get; set; }
    public bool IsActive { get; set; } = true;
    public int LowStockThreshold { get; set; } = 10;
    public bool IsDemoPrice { get; set; } = true;
    public int DisplayOrder { get; set; }

    public Inventory? Inventory { get; set; }
}

public class ProductImage : BaseEntity
{
    public Guid ProductId { get; set; }
    public Product Product { get; set; } = null!;

    public string ImageUrl { get; set; } = string.Empty;
    public string AltText { get; set; } = string.Empty;
    public ProductImageType ImageType { get; set; } = ProductImageType.FrontPackaging;
    public bool IsPrimary { get; set; }
    public int DisplayOrder { get; set; }
    public bool IsClientApproved { get; set; }
    public string? Notes { get; set; }
}

public class ProductIngredient : BaseEntity
{
    public Guid ProductId { get; set; }
    public Product Product { get; set; } = null!;

    public string Name { get; set; } = string.Empty;
    public string? PercentageOrNote { get; set; }
    public int DisplayOrder { get; set; }
    public bool IsPrimaryIngredient { get; set; }
}

public class ProductNutrition : BaseEntity
{
    public Guid ProductId { get; set; }
    public Product Product { get; set; } = null!;

    public string ServingSize { get; set; } = "100g";
    public string NutrientName { get; set; } = string.Empty;
    public string Value { get; set; } = string.Empty;
    public string? Unit { get; set; }
    public string? DailyValuePercent { get; set; }
    public bool IsVerifiedByClient { get; set; }
    public int DisplayOrder { get; set; }
}

public class ProductAllergen : BaseEntity
{
    public Guid ProductId { get; set; }
    public Product Product { get; set; } = null!;

    public string AllergenName { get; set; } = string.Empty;
    public string? SeverityNote { get; set; }
    public bool IsMayContain { get; set; }
}
