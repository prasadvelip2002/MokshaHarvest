using Microsoft.EntityFrameworkCore;
using MokshaHarvest.Application.Common;
using MokshaHarvest.Application.DTOs;
using MokshaHarvest.Application.Interfaces;
using MokshaHarvest.Domain.Entities;
using MokshaHarvest.Domain.Enums;
using MokshaHarvest.Domain.Exceptions;

namespace MokshaHarvest.Application.Services;

public class CatalogueService : ICatalogueService
{
    private readonly IAppDbContext _db;

    public CatalogueService(IAppDbContext db)
    {
        _db = db;
    }

    public async Task<IReadOnlyList<CategoryDto>> GetCategoriesAsync(CancellationToken ct = default)
    {
        return await _db.Categories
            .AsNoTracking()
            .Where(c => c.IsActive && !c.IsDeleted)
            .OrderBy(c => c.DisplayOrder)
            .Select(c => new CategoryDto(
                c.Id,
                c.Name,
                c.Slug,
                c.Description,
                c.ImageUrl,
                c.DisplayOrder,
                c.Products.Count(p => p.IsActive && !p.IsDraft && !p.IsDeleted)
            ))
            .ToListAsync(ct);
    }

    public async Task<PagedResult<ProductSummaryDto>> GetProductsAsync(ProductFilterQuery query, CancellationToken ct = default)
    {
        var page = Math.Max(1, query.Page);
        var pageSize = Math.Clamp(query.PageSize, 1, 50);

        var baseQuery = _db.Products
            .AsNoTracking()
            .Where(p => p.IsActive && !p.IsDraft && !p.IsDeleted);

        if (!string.IsNullOrWhiteSpace(query.CategorySlug))
        {
            var catSlug = query.CategorySlug.Trim().ToLowerInvariant();
            baseQuery = baseQuery.Where(p => p.Category.Slug.ToLower() == catSlug);
        }

        if (!string.IsNullOrWhiteSpace(query.Search))
        {
            var term = query.Search.Trim().ToLowerInvariant();
            baseQuery = baseQuery.Where(p =>
                p.Name.ToLower().Contains(term) ||
                p.ShortDescription.ToLower().Contains(term) ||
                p.Category.Name.ToLower().Contains(term) ||
                p.Ingredients.Any(i => i.Name.ToLower().Contains(term)));
        }

        if (query.MinPrice.HasValue)
        {
            baseQuery = baseQuery.Where(p =>
                p.Variants.Any(v => v.IsActive && !v.IsDeleted && v.SellingPrice >= query.MinPrice.Value));
        }

        if (query.MaxPrice.HasValue)
        {
            baseQuery = baseQuery.Where(p =>
                p.Variants.Any(v => v.IsActive && !v.IsDeleted && v.SellingPrice <= query.MaxPrice.Value));
        }

        if (query.InStockOnly == true)
        {
            baseQuery = baseQuery.Where(p =>
                p.Variants.Any(v => v.IsActive && !v.IsDeleted && v.Inventory != null && v.Inventory.AvailableStock > 0));
        }

        if (!string.IsNullOrWhiteSpace(query.WeightLabel))
        {
            var w = query.WeightLabel.Trim().ToLowerInvariant();
            baseQuery = baseQuery.Where(p =>
                p.Variants.Any(v => v.IsActive && !v.IsDeleted && v.VariantLabel.ToLower() == w));
        }

        if (!string.IsNullOrWhiteSpace(query.PackagingType) &&
            Enum.TryParse<PackagingType>(query.PackagingType, true, out var parsedPackaging))
        {
            baseQuery = baseQuery.Where(p =>
                p.Variants.Any(v => v.IsActive && !v.IsDeleted && v.PackagingType == parsedPackaging));
        }

        baseQuery = query.SortBy.ToLowerInvariant() switch
        {
            "price_asc" => baseQuery.OrderBy(p => p.Variants.Where(v => v.IsActive && !v.IsDeleted).Min(v => (decimal?)v.SellingPrice) ?? 0m),
            "price_desc" => baseQuery.OrderByDescending(p => p.Variants.Where(v => v.IsActive && !v.IsDeleted).Min(v => (decimal?)v.SellingPrice) ?? 0m),
            "newest" => baseQuery.OrderByDescending(p => p.CreatedAtUtc),
            "popular" => baseQuery.OrderByDescending(p => p.TotalSoldCount).ThenBy(p => p.DisplayOrder),
            "rating" => baseQuery.OrderByDescending(p => p.AverageRating).ThenByDescending(p => p.ReviewCount),
            _ => baseQuery.OrderByDescending(p => p.IsFeatured).ThenBy(p => p.DisplayOrder)
        };

        var projected = await SelectSummaries(baseQuery)
            .Skip((page - 1) * pageSize)
            .Take(pageSize)
            .ToListAsync(ct);

        var totalCount = page == 1 && projected.Count < pageSize
            ? projected.Count
            : await baseQuery.CountAsync(ct);

        return new PagedResult<ProductSummaryDto>
        {
            Items = projected.Select(MapProjectedSummary).ToList(),
            Page = page,
            PageSize = pageSize,
            TotalCount = totalCount
        };
    }

    public async Task<ProductDetailDto> GetProductBySlugAsync(string slug, CancellationToken ct = default)
    {
        var normalized = slug.Trim().ToLowerInvariant();
        var product = await _db.Products
            .AsNoTracking()
            .AsSplitQuery()
            .Include(p => p.Category)
            .Include(p => p.Images.OrderBy(i => i.DisplayOrder))
            .Include(p => p.Variants.Where(v => v.IsActive && !v.IsDeleted).OrderBy(v => v.DisplayOrder))
                .ThenInclude(v => v.Inventory)
            .Include(p => p.Ingredients.OrderBy(i => i.DisplayOrder))
            .Include(p => p.NutritionFacts.OrderBy(n => n.DisplayOrder))
            .Include(p => p.Allergens)
            .Include(p => p.Reviews.Where(r => r.IsApproved && !r.IsDeleted).OrderByDescending(r => r.CreatedAtUtc))
            .FirstOrDefaultAsync(p => p.Slug == normalized && p.IsActive && !p.IsDraft && !p.IsDeleted, ct)
            ?? throw new NotFoundException($"Product '{slug}' was not found.", "product_not_found");

        var relatedQuery = _db.Products
            .AsNoTracking()
            .Where(p => p.Id != product.Id && p.IsActive && !p.IsDraft && !p.IsDeleted)
            .OrderByDescending(p => p.CategoryId == product.CategoryId)
            .ThenBy(p => p.DisplayOrder)
            .Take(4);

        var related = await SelectSummaries(relatedQuery).ToListAsync(ct);

        return new ProductDetailDto(
            product.Id,
            product.CategoryId,
            product.Category.Name,
            product.Category.Slug,
            product.Name,
            product.Slug,
            product.ShortDescription,
            product.Description,
            product.HowToUse,
            product.StorageInstructions,
            product.ShelfLife,
            product.ManufacturerDetails,
            product.CountryOfOrigin,
            product.IsVegetarian,
            product.IsFeatured,
            product.IsBestSeller,
            product.MetaTitle,
            product.MetaDescription,
            product.AverageRating,
            product.ReviewCount,
            product.ComplianceReviewStatus,
            product.ComplianceNotes,
            product.Variants.OrderBy(v => v.DisplayOrder).Select(MapVariant).ToList(),
            product.Images.OrderBy(i => i.DisplayOrder).Select(i => new ProductImageDto(
                i.Id, i.ImageUrl, i.AltText, i.ImageType.ToString(), i.IsPrimary, i.DisplayOrder, i.IsClientApproved
            )).ToList(),
            product.Ingredients.OrderBy(i => i.DisplayOrder).Select(i => new ProductIngredientDto(
                i.Id, i.Name, i.PercentageOrNote, i.DisplayOrder, i.IsPrimaryIngredient
            )).ToList(),
            product.NutritionFacts.OrderBy(n => n.DisplayOrder).Select(n => new ProductNutritionDto(
                n.Id, n.ServingSize, n.NutrientName, n.Value, n.Unit, n.DailyValuePercent, n.IsVerifiedByClient
            )).ToList(),
            product.Allergens.Select(a => new ProductAllergenDto(
                a.Id, a.AllergenName, a.SeverityNote, a.IsMayContain
            )).ToList(),
            product.Reviews.Select(r => new ReviewDto(
                r.Id, r.ReviewerName, r.Rating, r.Title, r.Comment, r.IsVerifiedPurchase, r.AdminReply, r.CreatedAtUtc
            )).ToList(),
            related.Select(MapProjectedSummary).ToList()
        );
    }

    public async Task<IReadOnlyList<ProductSummaryDto>> SearchSuggestionsAsync(string term, CancellationToken ct = default)
    {
        if (string.IsNullOrWhiteSpace(term)) return Array.Empty<ProductSummaryDto>();
        var normalized = term.Trim().ToLowerInvariant();
        var query = _db.Products
            .AsNoTracking()
            .Where(p => p.IsActive && !p.IsDraft && !p.IsDeleted &&
                        (p.Name.ToLower().Contains(normalized) || p.Category.Name.ToLower().Contains(normalized)))
            .OrderBy(p => p.DisplayOrder)
            .Take(6);

        var items = await SelectSummaries(query).ToListAsync(ct);
        return items.Select(MapProjectedSummary).ToList();
    }

    private static IQueryable<ProjectedProductSummary> SelectSummaries(IQueryable<Product> query) =>
        query.Select(p => new ProjectedProductSummary(
            p.Id,
            p.Name,
            p.Slug,
            p.ShortDescription,
            p.Category.Name,
            p.Category.Slug,
            p.Images.OrderByDescending(i => i.IsPrimary).ThenBy(i => i.DisplayOrder).Select(i => i.ImageUrl).FirstOrDefault(),
            p.IsFeatured,
            p.IsBestSeller,
            p.IsVegetarian,
            p.AverageRating,
            p.ReviewCount,
            p.Variants
                .Where(v => v.IsActive && !v.IsDeleted)
                .OrderBy(v => v.DisplayOrder)
                .Select(v => new ProjectedVariant(
                    v.Id,
                    v.Sku,
                    v.Weight,
                    v.WeightUnit,
                    v.VariantLabel,
                    v.PackagingType,
                    v.Mrp,
                    v.SellingPrice,
                    v.TaxRatePercent,
                    v.HsnCode,
                    v.ImageUrl,
                    v.IsActive,
                    v.Inventory != null ? v.Inventory.AvailableStock : 0,
                    v.LowStockThreshold,
                    v.IsDemoPrice))
                .ToList()
        ));

    private static ProductSummaryDto MapProjectedSummary(ProjectedProductSummary p)
    {
        var variants = p.Variants.Select(v => BuildVariantDto(
            v.Id, v.Sku, v.Weight, v.WeightUnit, v.VariantLabel, v.PackagingType,
            v.Mrp, v.SellingPrice, v.TaxRatePercent, v.HsnCode, v.ImageUrl,
            v.IsActive, v.AvailableStock, v.LowStockThreshold, v.IsDemoPrice)).ToList();
        var firstVariant = variants.FirstOrDefault();

        return new ProductSummaryDto(
            p.Id,
            p.Name,
            p.Slug,
            p.ShortDescription,
            p.CategoryName,
            p.CategorySlug,
            p.PrimaryImageUrl ?? "/images/brand/moksha-logo.jpg",
            firstVariant?.SellingPrice ?? 0m,
            firstVariant?.Mrp,
            p.IsFeatured,
            p.IsBestSeller,
            p.IsVegetarian,
            p.AverageRating,
            p.ReviewCount,
            variants.Any(v => v.IsInStock),
            variants
        );
    }

    public static ProductSummaryDto MapToSummary(Product p)
    {
        var variants = p.Variants.Where(v => v.IsActive && !v.IsDeleted).OrderBy(v => v.DisplayOrder).Select(MapVariant).ToList();
        var primaryImage = p.Images.OrderByDescending(i => i.IsPrimary).ThenBy(i => i.DisplayOrder).FirstOrDefault()?.ImageUrl
            ?? "/images/brand/moksha-logo.jpg";
        var firstVariant = variants.FirstOrDefault();

        return new ProductSummaryDto(
            p.Id,
            p.Name,
            p.Slug,
            p.ShortDescription,
            p.Category.Name,
            p.Category.Slug,
            primaryImage,
            firstVariant?.SellingPrice ?? 0m,
            firstVariant?.Mrp,
            p.IsFeatured,
            p.IsBestSeller,
            p.IsVegetarian,
            p.AverageRating,
            p.ReviewCount,
            variants.Any(v => v.IsInStock),
            variants
        );
    }

    public static ProductVariantDto MapVariant(ProductVariant v) => BuildVariantDto(
        v.Id, v.Sku, v.Weight, v.WeightUnit, v.VariantLabel, v.PackagingType,
        v.Mrp, v.SellingPrice, v.TaxRatePercent, v.HsnCode, v.ImageUrl,
        v.IsActive, v.Inventory?.AvailableStock ?? 0, v.LowStockThreshold, v.IsDemoPrice);

    private static ProductVariantDto BuildVariantDto(
        Guid id,
        string sku,
        decimal weight,
        WeightUnit weightUnit,
        string variantLabel,
        PackagingType packagingType,
        decimal mrp,
        decimal sellingPrice,
        decimal taxRatePercent,
        string? hsnCode,
        string? imageUrl,
        bool isActive,
        int stock,
        int lowStockThreshold,
        bool isDemoPrice)
    {
        var discountAmt = Math.Max(0, mrp - sellingPrice);
        var discountPct = mrp > 0 ? Math.Round(discountAmt / mrp * 100m, 0) : 0m;

        return new ProductVariantDto(
            id,
            sku,
            weight,
            weightUnit.ToString(),
            variantLabel,
            packagingType.ToString(),
            mrp,
            sellingPrice,
            discountAmt,
            discountPct,
            taxRatePercent,
            hsnCode,
            imageUrl,
            isActive,
            stock,
            lowStockThreshold,
            stock > 0 && isActive,
            stock > 0 && stock <= lowStockThreshold,
            isDemoPrice
        );
    }

    private sealed record ProjectedProductSummary(
        Guid Id,
        string Name,
        string Slug,
        string ShortDescription,
        string CategoryName,
        string CategorySlug,
        string? PrimaryImageUrl,
        bool IsFeatured,
        bool IsBestSeller,
        bool IsVegetarian,
        decimal AverageRating,
        int ReviewCount,
        List<ProjectedVariant> Variants);

    private sealed record ProjectedVariant(
        Guid Id,
        string Sku,
        decimal Weight,
        WeightUnit WeightUnit,
        string VariantLabel,
        PackagingType PackagingType,
        decimal Mrp,
        decimal SellingPrice,
        decimal TaxRatePercent,
        string? HsnCode,
        string? ImageUrl,
        bool IsActive,
        int AvailableStock,
        int LowStockThreshold,
        bool IsDemoPrice);
}
