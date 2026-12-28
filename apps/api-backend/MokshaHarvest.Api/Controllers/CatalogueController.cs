using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.OutputCaching;
using Microsoft.EntityFrameworkCore;
using MokshaHarvest.Api.Services;
using MokshaHarvest.Application.Common;
using MokshaHarvest.Application.DTOs;
using MokshaHarvest.Application.Interfaces;

namespace MokshaHarvest.Api.Controllers;

[Route("api/v1")]
public class CatalogueController : BaseApiController
{
    private readonly ICatalogueService _catalogue;
    private readonly IAppDbContext _db;
    private readonly CatalogueCacheService _cache;

    public CatalogueController(ICatalogueService catalogue, IAppDbContext db, CatalogueCacheService cache)
    {
        _catalogue = catalogue;
        _db = db;
        _cache = cache;
    }

    [HttpGet("categories")]
    [OutputCache(PolicyName = "CatalogueList")]
    public async Task<ActionResult<ApiResponse<IReadOnlyList<CategoryDto>>>> GetCategories(CancellationToken ct)
    {
        var categories = await _cache.GetOrCreateAsync(
            "categories:all",
            CatalogueCacheService.CatalogueTag,
            TimeSpan.FromMinutes(5),
            _catalogue.GetCategoriesAsync,
            ct);
        Response.Headers.CacheControl = "public, max-age=60, stale-while-revalidate=300";
        return Ok(ApiResponse<IReadOnlyList<CategoryDto>>.Ok(categories));
    }

    [HttpGet("products")]
    [OutputCache(PolicyName = "CatalogueList")]
    public async Task<ActionResult<ApiResponse<PagedResult<ProductSummaryDto>>>> GetProducts(
        [FromQuery] string? search,
        [FromQuery] string? categorySlug,
        [FromQuery] decimal? minPrice,
        [FromQuery] decimal? maxPrice,
        [FromQuery] bool? inStockOnly,
        [FromQuery] string? weightLabel,
        [FromQuery] string? packagingType,
        [FromQuery] string sortBy = "featured",
        [FromQuery] int page = 1,
        [FromQuery] int pageSize = 12,
        CancellationToken ct = default)
    {
        var query = new ProductFilterQuery(search, categorySlug, minPrice, maxPrice, inStockOnly, weightLabel, packagingType, sortBy, page, pageSize);
        var cacheKey = $"products:{categorySlug?.Trim().ToLowerInvariant()}:{search?.Trim().ToLowerInvariant()}:{minPrice}:{maxPrice}:{inStockOnly}:{weightLabel?.Trim().ToLowerInvariant()}:{packagingType?.Trim().ToLowerInvariant()}:{sortBy.Trim().ToLowerInvariant()}:{Math.Max(1, page)}:{Math.Clamp(pageSize, 1, 50)}";
        var result = await _cache.GetOrCreateAsync(
            cacheKey,
            CatalogueCacheService.CatalogueTag,
            TimeSpan.FromSeconds(60),
            token => _catalogue.GetProductsAsync(query, token),
            ct);
        Response.Headers.CacheControl = "public, max-age=30, stale-while-revalidate=120";
        return Ok(ApiResponse<PagedResult<ProductSummaryDto>>.Ok(result));
    }

    [HttpGet("products/search")]
    [OutputCache(PolicyName = "CatalogueList")]
    public async Task<ActionResult<ApiResponse<IReadOnlyList<ProductSummaryDto>>>> SearchSuggestions([FromQuery] string q, CancellationToken ct)
    {
        var normalized = (q ?? string.Empty).Trim().ToLowerInvariant();
        if (string.IsNullOrEmpty(normalized))
            return Ok(ApiResponse<IReadOnlyList<ProductSummaryDto>>.Ok(Array.Empty<ProductSummaryDto>()));

        var items = await _cache.GetOrCreateAsync(
            $"search:{normalized}",
            CatalogueCacheService.CatalogueTag,
            TimeSpan.FromSeconds(60),
            token => _catalogue.SearchSuggestionsAsync(normalized, token),
            ct);
        Response.Headers.CacheControl = "public, max-age=30, stale-while-revalidate=60";
        return Ok(ApiResponse<IReadOnlyList<ProductSummaryDto>>.Ok(items));
    }

    [HttpGet("products/{slug}")]
    [OutputCache(PolicyName = "CatalogueDetail")]
    public async Task<ActionResult<ApiResponse<ProductDetailDto>>> GetProductBySlug(string slug, CancellationToken ct)
    {
        var normalized = slug.Trim().ToLowerInvariant();
        var detail = await _cache.GetOrCreateAsync(
            $"product:{normalized}",
            CatalogueCacheService.CatalogueTag,
            TimeSpan.FromMinutes(2),
            token => _catalogue.GetProductBySlugAsync(normalized, token),
            ct);
        Response.Headers.CacheControl = "public, max-age=60, stale-while-revalidate=300";
        return Ok(ApiResponse<ProductDetailDto>.Ok(detail));
    }

    [HttpGet("banners")]
    [OutputCache(PolicyName = "Banners")]
    public async Task<ActionResult<ApiResponse<IReadOnlyList<BannerDto>>>> GetActiveBanners(CancellationToken ct)
    {
        var banners = await _cache.GetOrCreateAsync(
            "banners:active",
            CatalogueCacheService.BannersTag,
            TimeSpan.FromMinutes(5),
            async token => (IReadOnlyList<BannerDto>)await _db.Banners.AsNoTracking()
                .Where(b => b.IsActive && !b.IsDeleted)
                .OrderBy(b => b.DisplayOrder)
                .Select(b => new BannerDto(b.Id, b.Title, b.Subtitle, b.ImageUrl, b.MobileImageUrl, b.CtaText, b.CtaLink, b.Placement, b.DisplayOrder, b.IsActive))
                .ToListAsync(token),
            ct);

        Response.Headers.CacheControl = "public, max-age=120, stale-while-revalidate=300";
        return Ok(ApiResponse<IReadOnlyList<BannerDto>>.Ok(banners));
    }

    [HttpGet("settings/public")]
    [OutputCache(PolicyName = "PublicSettings")]
    public async Task<ActionResult<ApiResponse<PublicStoreSettingsDto>>> GetPublicSettings(CancellationToken ct)
    {
        var dto = await _cache.GetOrCreateAsync(
            "settings:public",
            CatalogueCacheService.SettingsTag,
            TimeSpan.FromMinutes(5),
            async token =>
            {
                var map = await _db.StoreSettings.AsNoTracking()
                    .Where(s => s.IsPublic && !s.IsSensitive && !s.IsDeleted)
                    .ToDictionaryAsync(s => s.Key, s => s.Value, token);

                var announcementsRaw = map.GetValueOrDefault("Storefront:Announcements", "Homemade goodness, delivered to your doorstep.|Bulk orders available.|Discover authentic Karnataka flavours.");
                var announcements = announcementsRaw.Split('|', StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries);

                var codEnabled = !bool.TryParse(map.GetValueOrDefault("Payments:CodEnabled", "true"), out var cod) || cod;
                var freeThreshold = decimal.TryParse(map.GetValueOrDefault("Shipping:DefaultFreeThreshold", "799"), out var th) ? th : 799m;

                return new PublicStoreSettingsDto(
                    map.GetValueOrDefault("Brand:Name", "Moksha Harvest"),
                    map.GetValueOrDefault("Brand:Tagline", "Pure • Natural • Authentic"),
                    map.GetValueOrDefault("Brand:Message", "Made with Care for Better Living"),
                    map.GetValueOrDefault("Contact:WhatsAppNumber", "+91 9482893969"),
                    map.GetValueOrDefault("Social:InstagramHandle", "@moksha_harvest"),
                    map.GetValueOrDefault("Social:InstagramUrl", "https://www.instagram.com/moksha_harvest/"),
                    NullIfEmpty(map.GetValueOrDefault("Business:Address")),
                    NullIfEmpty(map.GetValueOrDefault("Contact:SupportEmail")),
                    NullIfEmpty(map.GetValueOrDefault("Compliance:FssaiLicenseNumber")),
                    NullIfEmpty(map.GetValueOrDefault("Compliance:Gstin")),
                    NullIfEmpty(map.GetValueOrDefault("Compliance:ManufacturerDetails")),
                    announcements,
                    codEnabled,
                    freeThreshold
                );
            },
            ct);

        Response.Headers.CacheControl = "public, max-age=120, stale-while-revalidate=300";
        return Ok(ApiResponse<PublicStoreSettingsDto>.Ok(dto));
    }

    private static string? NullIfEmpty(string? val) => string.IsNullOrWhiteSpace(val) ? null : val;
}
