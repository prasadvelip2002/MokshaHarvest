using System.Text;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using MokshaHarvest.Application.Common;
using MokshaHarvest.Application.DTOs;
using MokshaHarvest.Application.Interfaces;
using MokshaHarvest.Domain.Entities;
using MokshaHarvest.Domain.Enums;
using MokshaHarvest.Domain.Exceptions;

namespace MokshaHarvest.Api.Controllers;

[Authorize(Roles = "Admin,SuperAdmin,OrderManager")]
[Route("api/v1/admin")]
public class AdminController : BaseApiController
{
    private readonly IAppDbContext _db;
    private readonly IPaymentGatewayService _paymentGateway;
    private readonly IWhatsAppService _whatsApp;
    private readonly IFileStorageService _storage;
    private readonly ICatalogueCacheInvalidator _cacheInvalidator;

    public AdminController(
        IAppDbContext db,
        IPaymentGatewayService paymentGateway,
        IWhatsAppService whatsApp,
        IFileStorageService storage,
        ICatalogueCacheInvalidator cacheInvalidator)
    {
        _db = db;
        _paymentGateway = paymentGateway;
        _whatsApp = whatsApp;
        _storage = storage;
        _cacheInvalidator = cacheInvalidator;
    }

    [HttpGet("dashboard")]
    public async Task<ActionResult<ApiResponse<AdminDashboardDto>>> GetDashboard(CancellationToken ct)
    {
        var todayStart = DateTime.UtcNow.Date;
        var validOrders = await _db.Orders.AsNoTracking()
            .Include(o => o.Items)
            .Where(o => !o.IsDeleted)
            .ToListAsync(ct);

        var paidOrConfirmed = validOrders
            .Where(o =>
                o.OrderStatus != OrderStatus.Cancelled &&
                (o.PaymentStatus == PaymentStatus.Paid ||
                 (o.PaymentMethod == PaymentMethod.CashOnDelivery && o.OrderStatus != OrderStatus.PendingPayment)))
            .ToList();
        var totalRevenue = paidOrConfirmed.Sum(o => o.TotalAmount);
        var todayOrders = validOrders.Count(o => o.CreatedAtUtc >= todayStart);
        var pendingOrders = validOrders.Count(o => o.OrderStatus is OrderStatus.PendingPayment or OrderStatus.Confirmed or OrderStatus.Processing or OrderStatus.Packed);
        var deliveredOrders = validOrders.Count(o => o.OrderStatus == OrderStatus.Delivered);
        var totalCustomers = await _db.Users.CountAsync(ct);

        var variants = await _db.ProductVariants.AsNoTracking()
            .Include(v => v.Inventory)
            .Where(v => v.IsActive && !v.IsDeleted)
            .ToListAsync(ct);

        var lowStockCount = variants.Count(v => v.Inventory is not null && v.Inventory.AvailableStock > 0 && v.Inventory.AvailableStock <= v.LowStockThreshold);
        var outOfStockCount = variants.Count(v => (v.Inventory?.AvailableStock ?? 0) <= 0);

        var last7Days = Enumerable.Range(0, 7).Select(offset => todayStart.AddDays(-6 + offset)).ToList();
        var salesTrend = last7Days.Select(day =>
        {
            var dayOrders = paidOrConfirmed.Where(o => o.CreatedAtUtc.Date == day).ToList();
            return new SalesTrendPointDto(day.ToString("dd MMM"), dayOrders.Sum(o => o.TotalAmount), dayOrders.Count);
        }).ToList();

        var bestSelling = paidOrConfirmed
            .SelectMany(o => o.Items)
            .GroupBy(i => new { i.ProductId, i.ProductNameSnapshot })
            .Select(g => new BestSellerMetricDto(g.Key.ProductId, g.Key.ProductNameSnapshot, g.Sum(x => x.Quantity), g.Sum(x => x.LineTotalAmount)))
            .OrderByDescending(x => x.UnitsSold)
            .Take(5)
            .ToList();

        var productCategories = await _db.Products.AsNoTracking()
            .Include(p => p.Category)
            .ToDictionaryAsync(p => p.Id, p => p.Category.Name, ct);

        var categorySales = paidOrConfirmed
            .SelectMany(o => o.Items)
            .GroupBy(i => productCategories.GetValueOrDefault(i.ProductId, "Other"))
            .Select(g => new CategorySalesMetricDto(g.Key, g.Sum(x => x.LineTotalAmount), g.Sum(x => x.Quantity)))
            .OrderByDescending(x => x.Revenue)
            .ToList();

        var paymentDistribution = validOrders
            .GroupBy(o => o.PaymentMethod.ToString())
            .Select(g => new PaymentDistributionDto(g.Key, g.Count(), g.Sum(x => x.TotalAmount)))
            .ToList();

        var recentOrders = validOrders
            .OrderByDescending(o => o.CreatedAtUtc)
            .Take(8)
            .Select(o => new OrderSummaryDto(
                o.Id, o.OrderNumber, o.OrderStatus.ToString(), o.PaymentStatus.ToString(),
                o.PaymentMethod.ToString(), o.TotalAmount, o.Items.Sum(i => i.Quantity), o.CreatedAtUtc))
            .ToList();

        return Ok(ApiResponse<AdminDashboardDto>.Ok(new AdminDashboardDto(
            totalRevenue, validOrders.Count, todayOrders, totalCustomers,
            pendingOrders, deliveredOrders, lowStockCount, outOfStockCount,
            salesTrend, bestSelling, recentOrders, categorySales, paymentDistribution)));
    }

    // ---- PRODUCTS ----
    [HttpGet("products")]
    public async Task<ActionResult<ApiResponse<IReadOnlyList<object>>>> GetAdminProducts(CancellationToken ct)
    {
        var products = await _db.Products.AsNoTracking()
            .AsSplitQuery()
            .Include(p => p.Category)
            .Include(p => p.Images)
            .Include(p => p.Variants).ThenInclude(v => v.Inventory)
            .Where(p => !p.IsDeleted)
            .OrderBy(p => p.DisplayOrder)
            .Select(p => new
            {
                p.Id,
                p.Name,
                p.Slug,
                p.ShortDescription,
                p.Description,
                p.HowToUse,
                p.StorageInstructions,
                p.ShelfLife,
                p.ManufacturerDetails,
                CategoryName = p.Category.Name,
                p.CategoryId,
                p.IsVegetarian,
                p.IsActive,
                p.IsDraft,
                p.IsFeatured,
                p.IsBestSeller,
                p.MetaTitle,
                p.MetaDescription,
                p.ComplianceReviewStatus,
                p.ComplianceNotes,
                PrimaryImage = p.Images.OrderByDescending(i => i.IsPrimary).ThenBy(i => i.DisplayOrder).Select(i => i.ImageUrl).FirstOrDefault(),
                Images = p.Images.OrderByDescending(i => i.IsPrimary).ThenBy(i => i.DisplayOrder).Select(i => new
                {
                    i.Id,
                    i.ImageUrl,
                    i.AltText,
                    ImageType = i.ImageType.ToString(),
                    i.IsPrimary,
                    i.DisplayOrder,
                    i.IsClientApproved
                }),
                Variants = p.Variants.Where(v => !v.IsDeleted).OrderBy(v => v.DisplayOrder).ThenBy(v => v.SellingPrice).Select(v => new
                {
                    v.Id,
                    v.Sku,
                    v.Weight,
                    WeightUnit = v.WeightUnit.ToString(),
                    v.VariantLabel,
                    PackagingType = v.PackagingType.ToString(),
                    v.Mrp,
                    v.SellingPrice,
                    v.TaxRatePercent,
                    v.HsnCode,
                    v.ImageUrl,
                    v.IsDemoPrice,
                    AvailableStock = v.Inventory != null ? v.Inventory.AvailableStock : 0,
                    ReservedStock = v.Inventory != null ? v.Inventory.ReservedStock : 0,
                    v.LowStockThreshold,
                    v.IsActive
                })
            })
            .ToListAsync(ct);

        return Ok(ApiResponse<IReadOnlyList<object>>.Ok(products));
    }

    [Authorize(Roles = "Admin,SuperAdmin")]
    [HttpPost("products")]
    public async Task<ActionResult<ApiResponse<object>>> CreateProduct([FromBody] AdminUpsertProductDto dto, CancellationToken ct)
    {
        var slug = dto.Slug.Trim().ToLowerInvariant();
        if (await _db.Products.AnyAsync(p => p.Slug == slug, ct))
            throw new ConflictException($"Product slug '{slug}' already exists.");

        var product = new Product
        {
            CategoryId = dto.CategoryId,
            Name = dto.Name.Trim(),
            Slug = slug,
            ShortDescription = dto.ShortDescription.Trim(),
            Description = dto.Description.Trim(),
            HowToUse = dto.HowToUse,
            StorageInstructions = dto.StorageInstructions,
            ShelfLife = dto.ShelfLife,
            ManufacturerDetails = dto.ManufacturerDetails,
            IsVegetarian = dto.IsVegetarian,
            IsFeatured = dto.IsFeatured,
            IsBestSeller = dto.IsBestSeller,
            IsActive = dto.IsActive,
            IsDraft = dto.IsDraft,
            MetaTitle = dto.MetaTitle,
            MetaDescription = dto.MetaDescription,
            ComplianceReviewStatus = dto.ComplianceReviewStatus,
            ComplianceNotes = dto.ComplianceNotes
        };

        var variantOrder = 1;
        foreach (var v in dto.Variants)
        {
            product.Variants.Add(new ProductVariant
            {
                Sku = v.Sku.Trim(),
                Weight = v.Weight,
                WeightUnit = Enum.TryParse<WeightUnit>(v.WeightUnit, true, out var wu) ? wu : WeightUnit.G,
                VariantLabel = v.VariantLabel.Trim(),
                PackagingType = Enum.TryParse<PackagingType>(v.PackagingType, true, out var pt) ? pt : PackagingType.StandUpPouch,
                Mrp = v.Mrp,
                SellingPrice = v.SellingPrice,
                TaxRatePercent = v.TaxRatePercent,
                HsnCode = v.HsnCode,
                ImageUrl = v.ImageUrl,
                IsActive = v.IsActive,
                DisplayOrder = variantOrder++,
                LowStockThreshold = v.LowStockThreshold,
                IsDemoPrice = v.IsDemoPrice,
                Inventory = new Inventory { AvailableStock = Math.Max(0, v.InitialStock) }
            });
        }

        if (dto.Images is not null)
        {
            var imgOrder = 1;
            foreach (var img in dto.Images.Where(i => !string.IsNullOrWhiteSpace(i.ImageUrl)))
            {
                product.Images.Add(new ProductImage
                {
                    ImageUrl = img.ImageUrl.Trim(),
                    AltText = string.IsNullOrWhiteSpace(img.AltText) ? product.Name : img.AltText.Trim(),
                    ImageType = Enum.TryParse<ProductImageType>(img.ImageType, true, out var it) ? it : ProductImageType.FrontPackaging,
                    IsPrimary = img.IsPrimary || imgOrder == 1,
                    DisplayOrder = img.DisplayOrder > 0 ? img.DisplayOrder : imgOrder,
                    IsClientApproved = img.IsClientApproved
                });
                imgOrder++;
            }
        }

        foreach (var i in dto.Ingredients)
            product.Ingredients.Add(new ProductIngredient { Name = i.Name, PercentageOrNote = i.PercentageOrNote, DisplayOrder = i.DisplayOrder, IsPrimaryIngredient = i.IsPrimaryIngredient });
        foreach (var n in dto.NutritionFacts)
            product.NutritionFacts.Add(new ProductNutrition { ServingSize = n.ServingSize, NutrientName = n.NutrientName, Value = n.Value, Unit = n.Unit, DailyValuePercent = n.DailyValuePercent, IsVerifiedByClient = n.IsVerifiedByClient });
        foreach (var a in dto.Allergens)
            product.Allergens.Add(new ProductAllergen { AllergenName = a.AllergenName, SeverityNote = a.SeverityNote, IsMayContain = a.IsMayContain });

        _db.Products.Add(product);
        await RecordAuditAsync("CreateProduct", "Product", product.Id.ToString(), null, dto.Name, ct);
        await _db.SaveChangesAsync(ct);
        await _cacheInvalidator.InvalidateProductAsync(product.Slug, ct);

        return Ok(ApiResponse<object>.Ok(new { product.Id, product.Slug }, "Product created."));
    }

    [Authorize(Roles = "Admin,SuperAdmin")]
    [HttpPut("products/{id:guid}")]
    public async Task<ActionResult<ApiResponse<object>>> UpdateProduct(Guid id, [FromBody] AdminUpsertProductDto dto, CancellationToken ct)
    {
        var product = await _db.Products
            .Include(p => p.Variants).ThenInclude(v => v.Inventory)
            .Include(p => p.Images)
            .FirstOrDefaultAsync(p => p.Id == id && !p.IsDeleted, ct)
            ?? throw new NotFoundException("Product not found.");

        var slug = dto.Slug.Trim().ToLowerInvariant();
        if (await _db.Products.AnyAsync(p => p.Slug == slug && p.Id != id, ct))
            throw new ConflictException($"Product slug '{slug}' already exists.");

        var oldSlug = product.Slug;
        product.CategoryId = dto.CategoryId;
        product.Name = dto.Name.Trim();
        product.Slug = slug;
        product.ShortDescription = dto.ShortDescription.Trim();
        product.Description = dto.Description.Trim();
        product.HowToUse = dto.HowToUse;
        product.StorageInstructions = dto.StorageInstructions;
        product.ShelfLife = dto.ShelfLife;
        product.ManufacturerDetails = dto.ManufacturerDetails;
        product.IsVegetarian = dto.IsVegetarian;
        product.IsFeatured = dto.IsFeatured;
        product.IsBestSeller = dto.IsBestSeller;
        product.IsActive = dto.IsActive;
        product.IsDraft = dto.IsDraft;
        product.MetaTitle = dto.MetaTitle;
        product.MetaDescription = dto.MetaDescription;
        product.ComplianceReviewStatus = dto.ComplianceReviewStatus;
        product.ComplianceNotes = dto.ComplianceNotes;
        product.UpdatedAtUtc = DateTime.UtcNow;

        var variantOrder = 1;
        foreach (var v in dto.Variants)
        {
            var existingVar = v.Id.HasValue
                ? product.Variants.FirstOrDefault(x => x.Id == v.Id.Value && !x.IsDeleted)
                : null;

            if (existingVar is not null)
            {
                existingVar.Sku = v.Sku.Trim();
                existingVar.Weight = v.Weight;
                existingVar.WeightUnit = Enum.TryParse<WeightUnit>(v.WeightUnit, true, out var wu) ? wu : existingVar.WeightUnit;
                existingVar.VariantLabel = v.VariantLabel.Trim();
                existingVar.PackagingType = Enum.TryParse<PackagingType>(v.PackagingType, true, out var pt) ? pt : existingVar.PackagingType;
                existingVar.Mrp = v.Mrp;
                existingVar.SellingPrice = v.SellingPrice;
                existingVar.TaxRatePercent = v.TaxRatePercent;
                existingVar.HsnCode = v.HsnCode;
                existingVar.ImageUrl = v.ImageUrl;
                existingVar.IsActive = v.IsActive;
                existingVar.DisplayOrder = variantOrder++;
                existingVar.LowStockThreshold = v.LowStockThreshold;
                existingVar.IsDemoPrice = v.IsDemoPrice;
            }
            else
            {
                product.Variants.Add(new ProductVariant
                {
                    ProductId = product.Id,
                    Sku = v.Sku.Trim(),
                    Weight = v.Weight,
                    WeightUnit = Enum.TryParse<WeightUnit>(v.WeightUnit, true, out var wu) ? wu : WeightUnit.G,
                    VariantLabel = v.VariantLabel.Trim(),
                    PackagingType = Enum.TryParse<PackagingType>(v.PackagingType, true, out var pt) ? pt : PackagingType.StandUpPouch,
                    Mrp = v.Mrp,
                    SellingPrice = v.SellingPrice,
                    TaxRatePercent = v.TaxRatePercent,
                    HsnCode = v.HsnCode,
                    ImageUrl = v.ImageUrl,
                    IsActive = v.IsActive,
                    DisplayOrder = variantOrder++,
                    LowStockThreshold = v.LowStockThreshold,
                    IsDemoPrice = v.IsDemoPrice,
                    Inventory = new Inventory { AvailableStock = Math.Max(0, v.InitialStock) }
                });
            }
        }

        if (dto.Images is not null)
        {
            _db.ProductImages.RemoveRange(product.Images);
            var imgOrder = 1;
            foreach (var img in dto.Images.Where(i => !string.IsNullOrWhiteSpace(i.ImageUrl)))
            {
                product.Images.Add(new ProductImage
                {
                    ProductId = product.Id,
                    ImageUrl = img.ImageUrl.Trim(),
                    AltText = string.IsNullOrWhiteSpace(img.AltText) ? product.Name : img.AltText.Trim(),
                    ImageType = Enum.TryParse<ProductImageType>(img.ImageType, true, out var it) ? it : ProductImageType.FrontPackaging,
                    IsPrimary = img.IsPrimary || imgOrder == 1,
                    DisplayOrder = img.DisplayOrder > 0 ? img.DisplayOrder : imgOrder,
                    IsClientApproved = img.IsClientApproved
                });
                imgOrder++;
            }
        }

        await RecordAuditAsync("UpdateProduct", "Product", product.Id.ToString(), oldSlug, dto.Name, ct);
        await _db.SaveChangesAsync(ct);
        await _cacheInvalidator.InvalidateProductAsync(oldSlug, ct);
        if (!string.Equals(oldSlug, slug, StringComparison.OrdinalIgnoreCase))
            await _cacheInvalidator.InvalidateProductAsync(slug, ct);

        return Ok(ApiResponse<object>.Ok(new { product.Id, product.Slug }, "Product updated."));
    }

    [Authorize(Roles = "Admin,SuperAdmin")]
    [HttpPatch("products/{id:guid}/status")]
    public async Task<ActionResult<ApiResponse<string>>> ToggleProductStatus(Guid id, [FromQuery] bool isActive, [FromQuery] bool? isFeatured, CancellationToken ct)
    {
        var product = await _db.Products.FirstOrDefaultAsync(p => p.Id == id && !p.IsDeleted, ct)
            ?? throw new NotFoundException("Product not found.");
        product.IsActive = isActive;
        if (isFeatured.HasValue) product.IsFeatured = isFeatured.Value;
        product.UpdatedAtUtc = DateTime.UtcNow;
        await RecordAuditAsync("UpdateProductStatus", "Product", id.ToString(), null, $"IsActive={isActive}", ct);
        await _db.SaveChangesAsync(ct);
        await _cacheInvalidator.InvalidateProductAsync(product.Slug, ct);
        return Ok(ApiResponse<string>.Ok("updated", "Product status updated."));
    }

    [Authorize(Roles = "Admin,SuperAdmin")]
    [HttpPost("uploads/image")]
    public async Task<ActionResult<ApiResponse<string>>> UploadImage(IFormFile file, [FromQuery] string folder = "products", CancellationToken ct = default)
    {
        if (file is null || file.Length == 0)
            throw new DomainException("Please select an image file.", "empty_file");

        await using var stream = file.OpenReadStream();
        var url = await _storage.SaveImageAsync(stream, file.FileName, file.ContentType, folder, ct);
        return Ok(ApiResponse<string>.Ok(url, "Image uploaded."));
    }

    // ---- CATEGORIES ----
    [HttpGet("categories")]
    public async Task<ActionResult<ApiResponse<IReadOnlyList<CategoryDto>>>> GetCategories(CancellationToken ct)
    {
        var cats = await _db.Categories.AsNoTracking()
            .Where(c => !c.IsDeleted)
            .OrderBy(c => c.DisplayOrder)
            .Select(c => new CategoryDto(c.Id, c.Name, c.Slug, c.Description, c.ImageUrl, c.DisplayOrder, c.Products.Count))
            .ToListAsync(ct);
        return Ok(ApiResponse<IReadOnlyList<CategoryDto>>.Ok(cats));
    }

    // ---- INVENTORY ----
    [HttpGet("inventory")]
    public async Task<ActionResult<ApiResponse<IReadOnlyList<object>>>> GetInventory(CancellationToken ct)
    {
        var items = await _db.Inventories.AsNoTracking()
            .Include(i => i.ProductVariant).ThenInclude(v => v.Product)
            .Include(i => i.Batches)
            .Where(i => !i.ProductVariant.IsDeleted)
            .OrderBy(i => i.AvailableStock)
            .Select(i => new
            {
                i.Id,
                i.ProductVariantId,
                ProductName = i.ProductVariant.Product.Name,
                i.ProductVariant.VariantLabel,
                i.ProductVariant.Sku,
                i.AvailableStock,
                i.ReservedStock,
                i.DamagedStock,
                i.ProductVariant.LowStockThreshold,
                Batches = i.Batches.Select(b => new { b.Id, b.BatchNumber, b.ManufacturingDate, b.ExpiryDate, b.QuantityRemaining })
            })
            .ToListAsync(ct);

        return Ok(ApiResponse<IReadOnlyList<object>>.Ok(items));
    }

    [HttpPost("inventory/adjust")]
    public async Task<ActionResult<ApiResponse<string>>> AdjustInventory([FromBody] AdminAdjustInventoryDto dto, CancellationToken ct)
    {
        var inv = await _db.Inventories.FirstOrDefaultAsync(i => i.ProductVariantId == dto.ProductVariantId, ct)
            ?? throw new NotFoundException("Inventory record not found.");

        var txType = Enum.TryParse<InventoryTransactionType>(dto.TransactionType, true, out var parsed)
            ? parsed
            : InventoryTransactionType.Adjustment;

        if (txType is InventoryTransactionType.Damaged or InventoryTransactionType.Expired)
        {
            var absQty = Math.Abs(dto.QuantityDelta);
            if (inv.AvailableStock < absQty) throw new DomainException("Not enough available stock to mark damaged/expired.");
            inv.AvailableStock -= absQty;
            inv.DamagedStock += absQty;
        }
        else
        {
            if (inv.AvailableStock + dto.QuantityDelta < 0)
                throw new DomainException("Available stock cannot drop below zero.");
            inv.AvailableStock += dto.QuantityDelta;
        }

        Guid? batchId = null;
        if (txType == InventoryTransactionType.StockReceived && !string.IsNullOrWhiteSpace(dto.BatchNumber) && dto.QuantityDelta > 0)
        {
            var batch = new InventoryBatch
            {
                InventoryId = inv.Id,
                BatchNumber = dto.BatchNumber.Trim(),
                ManufacturingDate = dto.ManufacturingDate,
                ExpiryDate = dto.ExpiryDate,
                QuantityReceived = dto.QuantityDelta,
                QuantityRemaining = dto.QuantityDelta,
                Notes = dto.Notes
            };
            _db.InventoryBatches.Add(batch);
            batchId = batch.Id;
        }

        _db.InventoryTransactions.Add(new InventoryTransaction
        {
            InventoryId = inv.Id,
            BatchId = batchId,
            TransactionType = txType,
            QuantityDelta = dto.QuantityDelta,
            AvailableAfter = inv.AvailableStock,
            ReservedAfter = inv.ReservedStock,
            ReferenceType = "AdminAdjustment",
            Notes = dto.Notes,
            PerformedByUserId = CurrentUserId
        });

        await RecordAuditAsync("AdjustInventory", "Inventory", inv.Id.ToString(), null, $"{txType}: {dto.QuantityDelta}", ct);
        await _db.SaveChangesAsync(ct);
        await _cacheInvalidator.InvalidateAllAsync(ct);

        return Ok(ApiResponse<string>.Ok("adjusted", "Inventory updated."));
    }

    // ---- ORDERS ----
    [HttpGet("orders")]
    public async Task<ActionResult<ApiResponse<IReadOnlyList<OrderSummaryDto>>>> GetOrders([FromQuery] string? status, [FromQuery] string? search, CancellationToken ct)
    {
        var query = _db.Orders.AsNoTracking().Include(o => o.Items).Where(o => !o.IsDeleted);

        if (!string.IsNullOrWhiteSpace(status) && Enum.TryParse<OrderStatus>(status, true, out var st))
            query = query.Where(o => o.OrderStatus == st);

        if (!string.IsNullOrWhiteSpace(search))
        {
            var term = search.Trim().ToLowerInvariant();
            query = query.Where(o => o.OrderNumber.ToLower().Contains(term) || o.GuestEmail.ToLower().Contains(term) || o.GuestPhone.Contains(term));
        }

        var list = await query.OrderByDescending(o => o.CreatedAtUtc).Take(100)
            .Select(o => new OrderSummaryDto(
                o.Id, o.OrderNumber, o.OrderStatus.ToString(), o.PaymentStatus.ToString(),
                o.PaymentMethod.ToString(), o.TotalAmount, o.Items.Sum(i => i.Quantity), o.CreatedAtUtc))
            .ToListAsync(ct);

        return Ok(ApiResponse<IReadOnlyList<OrderSummaryDto>>.Ok(list));
    }

    [HttpPut("orders/{id:guid}/status")]
    public async Task<ActionResult<ApiResponse<string>>> UpdateOrderStatus(Guid id, [FromBody] AdminUpdateOrderStatusDto dto, CancellationToken ct)
    {
        var order = await _db.Orders.Include(o => o.StatusHistory).Include(o => o.Shipment)
            .FirstOrDefaultAsync(o => o.Id == id && !o.IsDeleted, ct)
            ?? throw new NotFoundException("Order not found.");

        if (!Enum.TryParse<OrderStatus>(dto.NewStatus, true, out var nextStatus))
            throw new DomainException("Invalid order status.");

        var prevStatus = order.OrderStatus;
        order.OrderStatus = nextStatus;
        order.UpdatedAtUtc = DateTime.UtcNow;
        if (nextStatus == OrderStatus.Delivered) order.DeliveredAtUtc = DateTime.UtcNow;

        if (!string.IsNullOrWhiteSpace(dto.TrackingNumber) && !string.IsNullOrWhiteSpace(dto.CourierName))
        {
            if (order.Shipment is null)
            {
                order.Shipment = new Shipment
                {
                    OrderId = order.Id,
                    CourierName = dto.CourierName.Trim(),
                    TrackingNumber = dto.TrackingNumber.Trim(),
                    TrackingUrl = dto.TrackingUrl?.Trim(),
                    ShippedAtUtc = DateTime.UtcNow
                };
            }
            else
            {
                order.Shipment.CourierName = dto.CourierName.Trim();
                order.Shipment.TrackingNumber = dto.TrackingNumber.Trim();
                order.Shipment.TrackingUrl = dto.TrackingUrl?.Trim();
            }
        }

        order.StatusHistory.Add(new OrderStatusHistory
        {
            OrderId = order.Id,
            FromStatus = prevStatus,
            ToStatus = nextStatus,
            Notes = dto.Notes,
            ChangedByUserId = CurrentUserId,
            ChangedByName = User.Identity?.Name ?? "Admin"
        });

        await RecordAuditAsync("UpdateOrderStatus", "Order", order.OrderNumber, prevStatus.ToString(), nextStatus.ToString(), ct);
        await _db.SaveChangesAsync(ct);

        if (!string.IsNullOrWhiteSpace(order.GuestPhone))
        {
            await _whatsApp.SendTemplateNotificationAsync(
                order.Id,
                order.GuestPhone,
                $"order_{nextStatus.ToString().ToLowerInvariant()}",
                new Dictionary<string, string>
                {
                    ["orderNumber"] = order.OrderNumber,
                    ["status"] = nextStatus.ToString(),
                    ["tracking"] = dto.TrackingNumber ?? "-"
                },
                ct);
        }

        return Ok(ApiResponse<string>.Ok("updated", $"Order updated to {nextStatus}."));
    }

    [Authorize(Roles = "Admin,SuperAdmin")]
    [HttpPost("orders/{id:guid}/refund")]
    public async Task<ActionResult<ApiResponse<string>>> ProcessRefund(Guid id, [FromBody] AdminProcessRefundDto dto, CancellationToken ct)
    {
        var order = await _db.Orders.Include(o => o.Payments).Include(o => o.Refunds)
            .FirstOrDefaultAsync(o => o.Id == id && !o.IsDeleted, ct)
            ?? throw new NotFoundException("Order not found.");

        var paidPayment = order.Payments.FirstOrDefault(p => p.Status == PaymentStatus.Paid && !string.IsNullOrWhiteSpace(p.GatewayPaymentId))
            ?? throw new DomainException("No settled online payment found for this order.", "no_settled_payment");

        var alreadyRefunded = order.Refunds.Sum(r => r.Amount);
        if (dto.Amount <= 0 || alreadyRefunded + dto.Amount > paidPayment.Amount)
            throw new DomainException("Refund amount exceeds remaining refundable balance.");

        var gwRefund = await _paymentGateway.CreateRefundAsync(paidPayment.GatewayPaymentId!, dto.Amount, dto.Reason, ct);
        if (!gwRefund.Success)
            throw new DomainException(gwRefund.ErrorMessage ?? "Refund gateway error.");

        _db.Refunds.Add(new Refund
        {
            OrderId = order.Id,
            PaymentId = paidPayment.Id,
            GatewayRefundId = gwRefund.GatewayRefundId,
            Amount = dto.Amount,
            Reason = dto.Reason,
            Status = "Processed",
            ProcessedByUserId = CurrentUserId,
            ProcessedAtUtc = DateTime.UtcNow
        });

        order.PaymentStatus = alreadyRefunded + dto.Amount >= paidPayment.Amount
            ? PaymentStatus.Refunded
            : PaymentStatus.PartiallyRefunded;

        await RecordAuditAsync("ProcessRefund", "Order", order.OrderNumber, null, $"Refunded ₹{dto.Amount:F2}", ct);
        await _db.SaveChangesAsync(ct);

        return Ok(ApiResponse<string>.Ok(gwRefund.GatewayRefundId, "Refund processed."));
    }

    // ---- CUSTOMERS & ENQUIRIES ----
    [HttpGet("customers")]
    public async Task<ActionResult<ApiResponse<IReadOnlyList<object>>>> GetCustomers(CancellationToken ct)
    {
        var customers = await _db.Users.AsNoTracking()
            .OrderByDescending(u => u.CreatedAtUtc)
            .Select(u => new
            {
                u.Id,
                u.FullName,
                u.Email,
                u.PhoneNumber,
                u.IsActive,
                u.CreatedAtUtc,
                OrderCount = u.Orders.Count,
                TotalSpent = u.Orders.Where(o => o.OrderStatus != OrderStatus.Cancelled).Sum(o => o.TotalAmount)
            })
            .Take(200)
            .ToListAsync(ct);

        return Ok(ApiResponse<IReadOnlyList<object>>.Ok(customers));
    }

    [HttpGet("enquiries")]
    public async Task<ActionResult<ApiResponse<object>>> GetEnquiries(CancellationToken ct)
    {
        var bulk = await _db.BulkOrderEnquiries.AsNoTracking().OrderByDescending(b => b.CreatedAtUtc).Take(100).ToListAsync(ct);
        var contact = await _db.ContactEnquiries.AsNoTracking().OrderByDescending(c => c.CreatedAtUtc).Take(100).ToListAsync(ct);
        var subscribers = await _db.NewsletterSubscribers.AsNoTracking().OrderByDescending(n => n.CreatedAtUtc).Take(200).ToListAsync(ct);
        return Ok(ApiResponse<object>.Ok(new { bulk, contact, subscribers }));
    }

    // ---- COUPONS & BANNERS ----
    [HttpGet("coupons")]
    public async Task<ActionResult<ApiResponse<IReadOnlyList<Coupon>>>> GetCoupons(CancellationToken ct)
    {
        var list = await _db.Coupons.AsNoTracking().Where(c => !c.IsDeleted).OrderByDescending(c => c.CreatedAtUtc).ToListAsync(ct);
        return Ok(ApiResponse<IReadOnlyList<Coupon>>.Ok(list));
    }

    [Authorize(Roles = "Admin,SuperAdmin")]
    [HttpPost("coupons")]
    public async Task<ActionResult<ApiResponse<Coupon>>> CreateCoupon([FromBody] AdminUpsertCouponDto dto, CancellationToken ct)
    {
        var code = dto.Code.Trim().ToUpperInvariant();
        if (await _db.Coupons.AnyAsync(c => c.Code == code, ct))
            throw new ConflictException($"Coupon '{code}' already exists.");

        var coupon = new Coupon
        {
            Code = code,
            Description = dto.Description,
            DiscountType = Enum.Parse<DiscountType>(dto.DiscountType, true),
            DiscountValue = dto.DiscountValue,
            MinimumOrderAmount = dto.MinimumOrderAmount,
            MaxDiscountAmount = dto.MaxDiscountAmount,
            UsageLimitTotal = dto.UsageLimitTotal,
            UsageLimitPerUser = dto.UsageLimitPerUser,
            StartsAtUtc = dto.StartsAtUtc,
            EndsAtUtc = dto.EndsAtUtc,
            ApplicableCategoryId = dto.ApplicableCategoryId,
            ApplicableProductId = dto.ApplicableProductId,
            IsActive = dto.IsActive
        };
        _db.Coupons.Add(coupon);
        await _db.SaveChangesAsync(ct);
        return Ok(ApiResponse<Coupon>.Ok(coupon, "Coupon created."));
    }

    [HttpGet("banners")]
    public async Task<ActionResult<ApiResponse<IReadOnlyList<Banner>>>> GetBanners(CancellationToken ct)
    {
        var banners = await _db.Banners.AsNoTracking().Where(b => !b.IsDeleted).OrderBy(b => b.DisplayOrder).ToListAsync(ct);
        return Ok(ApiResponse<IReadOnlyList<Banner>>.Ok(banners));
    }

    // ---- REPORTS & EXPORT ----
    [HttpGet("reports/sales-csv")]
    public async Task<IActionResult> ExportSalesCsv(CancellationToken ct)
    {
        var orders = await _db.Orders.AsNoTracking()
            .Where(o => !o.IsDeleted)
            .OrderByDescending(o => o.CreatedAtUtc)
            .ToListAsync(ct);

        var sb = new StringBuilder();
        sb.AppendLine("OrderNumber,DateUtc,OrderStatus,PaymentStatus,PaymentMethod,Subtotal,Discount,Tax,Shipping,Total");
        foreach (var o in orders)
        {
            sb.AppendLine($"{o.OrderNumber},{o.CreatedAtUtc:O},{o.OrderStatus},{o.PaymentStatus},{o.PaymentMethod},{o.SubtotalAmount},{o.DiscountAmount},{o.TaxAmount},{o.ShippingAmount},{o.TotalAmount}");
        }

        return File(Encoding.UTF8.GetBytes(sb.ToString()), "text/csv", $"moksha-harvest-sales-{DateTime.UtcNow:yyyyMMdd}.csv");
    }

    // ---- SETTINGS ----
    [Authorize(Roles = "Admin,SuperAdmin")]
    [HttpGet("settings")]
    public async Task<ActionResult<ApiResponse<IReadOnlyList<StoreSetting>>>> GetSettings(CancellationToken ct)
    {
        var settings = await _db.StoreSettings.AsNoTracking().Where(s => !s.IsSensitive).OrderBy(s => s.Group).ThenBy(s => s.Key).ToListAsync(ct);
        return Ok(ApiResponse<IReadOnlyList<StoreSetting>>.Ok(settings));
    }

    [Authorize(Roles = "Admin,SuperAdmin")]
    [HttpPut("settings")]
    public async Task<ActionResult<ApiResponse<string>>> UpdateSettings([FromBody] IReadOnlyList<AdminSettingUpdateDto> updates, CancellationToken ct)
    {
        foreach (var upd in updates)
        {
            var existing = await _db.StoreSettings.FirstOrDefaultAsync(s => s.Key == upd.Key, ct);
            if (existing is null)
            {
                _db.StoreSettings.Add(new StoreSetting { Key = upd.Key, Value = upd.Value, Group = upd.Group, IsPublic = upd.IsPublic });
            }
            else
            {
                existing.Value = upd.Value;
                existing.UpdatedAtUtc = DateTime.UtcNow;
            }
        }
        await RecordAuditAsync("UpdateStoreSettings", "StoreSetting", "Bulk", null, $"{updates.Count} keys updated", ct);
        await _db.SaveChangesAsync(ct);
        await _cacheInvalidator.InvalidateSettingsAsync(ct);
        return Ok(ApiResponse<string>.Ok("saved", "Store settings updated."));
    }

    private Task RecordAuditAsync(string action, string entityName, string entityId, string? oldVal, string? newVal, CancellationToken ct)
    {
        _db.AuditLogs.Add(new AuditLog
        {
            UserId = CurrentUserId,
            UserEmail = User.Identity?.Name,
            Action = action,
            EntityName = entityName,
            EntityId = entityId,
            OldValuesJson = oldVal,
            NewValuesJson = newVal,
            IpAddress = HttpContext.Connection.RemoteIpAddress?.ToString()
        });
        return Task.CompletedTask;
    }
}
