using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using MokshaHarvest.Application.Common;
using MokshaHarvest.Application.DTOs;
using MokshaHarvest.Application.Interfaces;

namespace MokshaHarvest.Api.Controllers;

[Route("api/v1")]
public class CatalogueController : BaseApiController
{
    private readonly ICatalogueService _catalogue;
    private readonly IAppDbContext _db;

    public CatalogueController(ICatalogueService catalogue, IAppDbContext db)
    {
        _catalogue = catalogue;
        _db = db;
    }

    [HttpGet("categories")]
    public async Task<ActionResult<ApiResponse<IReadOnlyList<CategoryDto>>>> GetCategories(CancellationToken ct)
    {
        var categories = await _catalogue.GetCategoriesAsync(ct);
        return Ok(ApiResponse<IReadOnlyList<CategoryDto>>.Ok(categories));
    }

    [HttpGet("products")]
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
        var result = await _catalogue.GetProductsAsync(
            new ProductFilterQuery(search, categorySlug, minPrice, maxPrice, inStockOnly, weightLabel, packagingType, sortBy, page, pageSize),
            ct);
        return Ok(ApiResponse<PagedResult<ProductSummaryDto>>.Ok(result));
    }

    [HttpGet("products/search")]
    public async Task<ActionResult<ApiResponse<IReadOnlyList<ProductSummaryDto>>>> SearchSuggestions([FromQuery] string q, CancellationToken ct)
    {
        var items = await _catalogue.SearchSuggestionsAsync(q, ct);
        return Ok(ApiResponse<IReadOnlyList<ProductSummaryDto>>.Ok(items));
    }

    [HttpGet("products/{slug}")]
    public async Task<ActionResult<ApiResponse<ProductDetailDto>>> GetProductBySlug(string slug, CancellationToken ct)
    {
        var detail = await _catalogue.GetProductBySlugAsync(slug, ct);
        return Ok(ApiResponse<ProductDetailDto>.Ok(detail));
    }

    [HttpGet("banners")]
    public async Task<ActionResult<ApiResponse<IReadOnlyList<BannerDto>>>> GetActiveBanners(CancellationToken ct)
    {
        var banners = await _db.Banners.AsNoTracking()
            .Where(b => b.IsActive && !b.IsDeleted)
            .OrderBy(b => b.DisplayOrder)
            .Select(b => new BannerDto(b.Id, b.Title, b.Subtitle, b.ImageUrl, b.MobileImageUrl, b.CtaText, b.CtaLink, b.Placement, b.DisplayOrder, b.IsActive))
            .ToListAsync(ct);

        return Ok(ApiResponse<IReadOnlyList<BannerDto>>.Ok(banners));
    }

    [HttpGet("settings/public")]
    public async Task<ActionResult<ApiResponse<PublicStoreSettingsDto>>> GetPublicSettings(CancellationToken ct)
    {
        var map = await _db.StoreSettings.AsNoTracking()
            .Where(s => s.IsPublic && !s.IsSensitive && !s.IsDeleted)
            .ToDictionaryAsync(s => s.Key, s => s.Value, ct);

        var announcementsRaw = map.GetValueOrDefault("Storefront:Announcements", "Homemade goodness, delivered to your doorstep.|Bulk orders available.|Discover authentic Karnataka flavours.");
        var announcements = announcementsRaw.Split('|', StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries);

        var codEnabled = !bool.TryParse(map.GetValueOrDefault("Payments:CodEnabled", "true"), out var cod) || cod;
        var freeThreshold = decimal.TryParse(map.GetValueOrDefault("Shipping:DefaultFreeThreshold", "799"), out var th) ? th : 799m;

        var dto = new PublicStoreSettingsDto(
            map.GetValueOrDefault("Brand:Name", "Moksha Harvest"),
            map.GetValueOrDefault("Brand:Tagline", "Pure • Natural • Authentic"),
            map.GetValueOrDefault("Brand:Message", "Made with Care for Better Living"),
            map.GetValueOrDefault("Contact:WhatsAppNumber", "+91 8073848154"),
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

        return Ok(ApiResponse<PublicStoreSettingsDto>.Ok(dto));
    }

    private static string? NullIfEmpty(string? val) => string.IsNullOrWhiteSpace(val) ? null : val;
}
