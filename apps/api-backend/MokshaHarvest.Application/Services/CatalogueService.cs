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

        var productsQuery = _db.Products
            .AsNoTracking()
            .AsSplitQuery()
            .Include(p => p.Category)
            .Include(p => p.Images)
            .Include(p => p.Variants.Where(v => v.IsActive && !v.IsDeleted))
                .ThenInclude(v => v.Inventory)
            .Where(p => p.IsActive && !p.IsDraft && !p.IsDeleted);

        if (!string.IsNullOrWhiteSpace(query.CategorySlug))
        {
            var catSlug = query.CategorySlug.Trim().ToLowerInvariant();
            productsQuery = productsQuery.Where(p => p.Category.Slug.ToLower() == catSlug);
        }

        if (!string.IsNullOrWhiteSpace(query.Search))
        {
            var term = query.Search.Trim().ToLowerInvariant();
            productsQuery = productsQuery.Where(p =>
                p.Name.ToLower().Contains(term) ||
                p.ShortDescription.ToLower().Contains(term) ||
                p.Category.Name.ToLower().Contains(term) ||
                p.Ingredients.Any(i => i.Name.ToLower().Contains(term)));
        }

        if (query.MinPrice.HasValue)
        {
            productsQuery = productsQuery.Where(p =>
                p.Variants.Any(v => v.IsActive && v.SellingPrice >= query.MinPrice.Value));
        }

        if (query.MaxPrice.HasValue)
        {
            productsQuery = productsQuery.Where(p =>
                p.Variants.Any(v => v.IsActive && v.SellingPrice <= query.MaxPrice.Value));
        }

        if (query.InStockOnly == true)
        {
            productsQuery = productsQuery.Where(p =>
                p.Variants.Any(v => v.IsActive && v.Inventory != null && v.Inventory.AvailableStock > 0));
        }

        if (!string.IsNullOrWhiteSpace(query.WeightLabel))
        {
            var w = query.WeightLabel.Trim().ToLowerInvariant();
            productsQuery = productsQuery.Where(p =>
                p.Variants.Any(v => v.IsActive && v.VariantLabel.ToLower() == w));
        }

        if (!string.IsNullOrWhiteSpace(query.PackagingType) &&
            Enum.TryParse<PackagingType>(query.PackagingType, true, out var parsedPackaging))
        {
            productsQuery = productsQuery.Where(p =>
                p.Variants.Any(v => v.IsActive && v.PackagingType == parsedPackaging));
        }

        productsQuery = query.SortBy.ToLowerInvariant() switch
        {
            "price_asc" => productsQuery.OrderBy(p => p.Variants.Where(v => v.IsActive).Min(v => (decimal?)v.SellingPrice) ?? 0m),
            "price_desc" => productsQuery.OrderByDescending(p => p.Variants.Where(v => v.IsActive).Min(v => (decimal?)v.SellingPrice) ?? 0m),
            "newest" => productsQuery.OrderByDescending(p => p.CreatedAtUtc),
            "popular" => productsQuery.OrderByDescending(p => p.TotalSoldCount).ThenBy(p => p.DisplayOrder),
            "rating" => productsQuery.OrderByDescending(p => p.AverageRating).ThenByDescending(p => p.ReviewCount),
            _ => productsQuery.OrderByDescending(p => p.IsFeatured).ThenBy(p => p.DisplayOrder)
        };

        var totalCount = await productsQuery.CountAsync(ct);
        var items = await productsQuery
            .Skip((page - 1) * pageSize)
            .Take(pageSize)
            .ToListAsync(ct);

        return new PagedResult<ProductSummaryDto>
        {
            Items = items.Select(MapToSummary).ToList(),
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

        var related = await _db.Products
            .AsNoTracking()
            .AsSplitQuery()
            .Include(p => p.Category)
            .Include(p => p.Images)
            .Include(p => p.Variants.Where(v => v.IsActive && !v.IsDeleted))
                .ThenInclude(v => v.Inventory)
            .Where(p => p.Id != product.Id && p.IsActive && !p.IsDraft && !p.IsDeleted)
            .OrderByDescending(p => p.CategoryId == product.CategoryId)
            .ThenBy(p => p.DisplayOrder)
            .Take(4)
            .ToListAsync(ct);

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
            related.Select(MapToSummary).ToList()
        );
    }

    public async Task<IReadOnlyList<ProductSummaryDto>> SearchSuggestionsAsync(string term, CancellationToken ct = default)
    {
        if (string.IsNullOrWhiteSpace(term)) return Array.Empty<ProductSummaryDto>();
        var normalized = term.Trim().ToLowerInvariant();
        var items = await _db.Products
            .AsNoTracking()
            .AsSplitQuery()
            .Include(p => p.Category)
            .Include(p => p.Images)
            .Include(p => p.Variants.Where(v => v.IsActive && !v.IsDeleted))
                .ThenInclude(v => v.Inventory)
            .Where(p => p.IsActive && !p.IsDraft && !p.IsDeleted &&
                        (p.Name.ToLower().Contains(normalized) || p.Category.Name.ToLower().Contains(normalized)))
            .OrderBy(p => p.DisplayOrder)
            .Take(6)
            .ToListAsync(ct);

        return items.Select(MapToSummary).ToList();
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

    public static ProductVariantDto MapVariant(ProductVariant v)
    {
        var stock = v.Inventory?.AvailableStock ?? 0;
        var discountAmt = Math.Max(0, v.Mrp - v.SellingPrice);
        var discountPct = v.Mrp > 0 ? Math.Round(discountAmt / v.Mrp * 100m, 0) : 0m;

        return new ProductVariantDto(
            v.Id,
            v.Sku,
            v.Weight,
            v.WeightUnit.ToString(),
            v.VariantLabel,
            v.PackagingType.ToString(),
            v.Mrp,
            v.SellingPrice,
            discountAmt,
            discountPct,
            v.TaxRatePercent,
            v.HsnCode,
            v.ImageUrl,
            v.IsActive,
            stock,
            v.LowStockThreshold,
            stock > 0 && v.IsActive,
            stock > 0 && stock <= v.LowStockThreshold,
            v.IsDemoPrice
        );
    }
}
