using Microsoft.EntityFrameworkCore;
using MokshaHarvest.Application.DTOs;
using MokshaHarvest.Application.Interfaces;
using MokshaHarvest.Domain.Entities;
using MokshaHarvest.Domain.Exceptions;

namespace MokshaHarvest.Application.Services;

public class CartService : ICartService
{
    private readonly IAppDbContext _db;

    public CartService(IAppDbContext db)
    {
        _db = db;
    }

    public async Task<CartDto> GetCartAsync(Guid? userId, string? guestToken, CancellationToken ct = default)
    {
        var cart = await LoadOrCreateCartAsync(userId, guestToken, createIfMissing: false, ct);
        return cart is null ? EmptyCart() : await BuildCartDtoAsync(cart, ct);
    }

    public async Task<CartDto> AddItemAsync(Guid? userId, AddToCartRequestDto request, CancellationToken ct = default)
    {
        if (request.Quantity <= 0) throw new DomainException("Quantity must be at least 1.", "invalid_quantity");

        var variant = await _db.ProductVariants
            .Include(v => v.Product)
            .Include(v => v.Inventory)
            .FirstOrDefaultAsync(v => v.Id == request.ProductVariantId && v.IsActive && !v.IsDeleted, ct)
            ?? throw new NotFoundException("Product variant not found.", "variant_not_found");

        if (!variant.Product.IsActive || variant.Product.IsDraft || variant.Product.IsDeleted)
            throw new DomainException("This product is currently unavailable.", "product_unavailable");

        var availableStock = variant.Inventory?.AvailableStock ?? 0;
        if (availableStock <= 0)
            throw new DomainException($"{variant.Product.Name} ({variant.VariantLabel}) is currently out of stock.", "out_of_stock");

        var cart = await LoadOrCreateCartAsync(userId, request.GuestToken, createIfMissing: true, ct)
            ?? throw new DomainException("Cart identifier (authenticated user or guest token) is required.", "cart_identity_required");

        var existingItem = cart.Items.FirstOrDefault(i => i.ProductVariantId == variant.Id && !i.IsDeleted);
        var desiredQty = (existingItem?.Quantity ?? 0) + request.Quantity;

        if (desiredQty > availableStock)
            throw new DomainException($"Only {availableStock} units available in stock for {variant.Product.Name} ({variant.VariantLabel}).", "insufficient_stock");

        if (existingItem is not null)
        {
            existingItem.Quantity = desiredQty;
            existingItem.UnitPriceSnapshot = variant.SellingPrice;
            existingItem.UpdatedAtUtc = DateTime.UtcNow;
        }
        else
        {
            cart.Items.Add(new CartItem
            {
                CartId = cart.Id,
                ProductVariantId = variant.Id,
                Quantity = request.Quantity,
                UnitPriceSnapshot = variant.SellingPrice
            });
        }

        cart.LastActivityAtUtc = DateTime.UtcNow;
        await _db.SaveChangesAsync(ct);

        return await GetCartAsync(userId, request.GuestToken, ct);
    }

    public async Task<CartDto> UpdateItemQuantityAsync(Guid? userId, Guid itemId, UpdateCartItemRequestDto request, CancellationToken ct = default)
    {
        var cart = await LoadOrCreateCartAsync(userId, request.GuestToken, createIfMissing: false, ct)
            ?? throw new NotFoundException("Cart not found.", "cart_not_found");

        var item = cart.Items.FirstOrDefault(i => i.Id == itemId && !i.IsDeleted)
            ?? throw new NotFoundException("Cart item not found.", "cart_item_not_found");

        if (request.Quantity <= 0)
        {
            _db.CartItems.Remove(item);
        }
        else
        {
            var available = item.ProductVariant.Inventory?.AvailableStock ?? 0;
            if (request.Quantity > available)
                throw new DomainException($"Only {available} units available in stock.", "insufficient_stock");

            item.Quantity = request.Quantity;
            item.UnitPriceSnapshot = item.ProductVariant.SellingPrice;
            item.UpdatedAtUtc = DateTime.UtcNow;
        }

        cart.LastActivityAtUtc = DateTime.UtcNow;
        await _db.SaveChangesAsync(ct);

        return await GetCartAsync(userId, request.GuestToken, ct);
    }

    public async Task<CartDto> RemoveItemAsync(Guid? userId, Guid itemId, string? guestToken, CancellationToken ct = default)
    {
        var cart = await LoadOrCreateCartAsync(userId, guestToken, createIfMissing: false, ct)
            ?? throw new NotFoundException("Cart not found.", "cart_not_found");

        var item = cart.Items.FirstOrDefault(i => i.Id == itemId && !i.IsDeleted);
        if (item is not null)
        {
            _db.CartItems.Remove(item);
            cart.LastActivityAtUtc = DateTime.UtcNow;
            await _db.SaveChangesAsync(ct);
        }

        return await GetCartAsync(userId, guestToken, ct);
    }

    public async Task<CartDto> ApplyCouponAsync(Guid? userId, ApplyCouponRequestDto request, CancellationToken ct = default)
    {
        var cart = await LoadOrCreateCartAsync(userId, request.GuestToken, createIfMissing: false, ct)
            ?? throw new DomainException("Your cart is empty.", "empty_cart");

        var code = request.CouponCode.Trim().ToUpperInvariant();
        var coupon = await _db.Coupons.FirstOrDefaultAsync(c => c.Code.ToUpper() == code && !c.IsDeleted, ct)
            ?? throw new NotFoundException("Coupon code not found.", "coupon_not_found");

        var subtotal = cart.Items.Where(i => !i.IsDeleted).Sum(i => i.ProductVariant.SellingPrice * i.Quantity);
        var discount = PricingAndTaxHelper.CalculateDiscount(coupon, subtotal, cart.Items.Where(i => !i.IsDeleted).ToList());
        if (discount <= 0)
            throw new DomainException("Coupon is not applicable to the current cart or minimum order value is not met.", "coupon_invalid");

        cart.AppliedCouponCode = coupon.Code;
        await _db.SaveChangesAsync(ct);

        return await BuildCartDtoAsync(cart, ct);
    }

    public async Task<CartDto> RemoveCouponAsync(Guid? userId, string? guestToken, CancellationToken ct = default)
    {
        var cart = await LoadOrCreateCartAsync(userId, guestToken, createIfMissing: false, ct);
        if (cart is not null)
        {
            cart.AppliedCouponCode = null;
            await _db.SaveChangesAsync(ct);
            return await BuildCartDtoAsync(cart, ct);
        }
        return EmptyCart();
    }

    public async Task MergeGuestCartAsync(Guid userId, string guestToken, CancellationToken ct = default)
    {
        if (string.IsNullOrWhiteSpace(guestToken)) return;

        var guestCart = await LoadOrCreateCartAsync(null, guestToken, createIfMissing: false, ct);
        if (guestCart is null || guestCart.Items.Count == 0) return;

        var userCart = await LoadOrCreateCartAsync(userId, null, createIfMissing: true, ct)!;
        foreach (var guestItem in guestCart.Items.Where(i => !i.IsDeleted))
        {
            var available = guestItem.ProductVariant.Inventory?.AvailableStock ?? 0;
            if (available <= 0) continue;

            var existing = userCart!.Items.FirstOrDefault(i => i.ProductVariantId == guestItem.ProductVariantId && !i.IsDeleted);
            if (existing is not null)
            {
                existing.Quantity = Math.Min(available, existing.Quantity + guestItem.Quantity);
            }
            else
            {
                userCart.Items.Add(new CartItem
                {
                    CartId = userCart.Id,
                    ProductVariantId = guestItem.ProductVariantId,
                    Quantity = Math.Min(available, guestItem.Quantity),
                    UnitPriceSnapshot = guestItem.ProductVariant.SellingPrice
                });
            }
        }

        if (string.IsNullOrWhiteSpace(userCart!.AppliedCouponCode) && !string.IsNullOrWhiteSpace(guestCart.AppliedCouponCode))
            userCart.AppliedCouponCode = guestCart.AppliedCouponCode;

        _db.Carts.Remove(guestCart);
        await _db.SaveChangesAsync(ct);
    }

    private async Task<Cart?> LoadOrCreateCartAsync(Guid? userId, string? guestToken, bool createIfMissing, CancellationToken ct)
    {
        IQueryable<Cart> query = _db.Carts
            .Include(c => c.Items)
                .ThenInclude(i => i.ProductVariant)
                    .ThenInclude(v => v.Product)
                        .ThenInclude(p => p.Images)
            .Include(c => c.Items)
                .ThenInclude(i => i.ProductVariant)
                    .ThenInclude(v => v.Inventory);

        Cart? cart = null;
        if (userId.HasValue)
            cart = await query.FirstOrDefaultAsync(c => c.UserId == userId.Value && !c.IsDeleted, ct);
        else if (!string.IsNullOrWhiteSpace(guestToken))
            cart = await query.FirstOrDefaultAsync(c => c.GuestToken == guestToken && !c.IsDeleted, ct);

        if (cart is null && createIfMissing && (userId.HasValue || !string.IsNullOrWhiteSpace(guestToken)))
        {
            cart = new Cart
            {
                UserId = userId,
                GuestToken = userId.HasValue ? null : guestToken
            };
            _db.Carts.Add(cart);
            await _db.SaveChangesAsync(ct);
        }

        return cart;
    }

    private async Task<CartDto> BuildCartDtoAsync(Cart cart, CancellationToken ct)
    {
        var activeItems = cart.Items.Where(i => !i.IsDeleted && i.ProductVariant.IsActive).ToList();
        var subtotal = activeItems.Sum(i => i.ProductVariant.SellingPrice * i.Quantity);

        Coupon? coupon = null;
        if (!string.IsNullOrWhiteSpace(cart.AppliedCouponCode))
        {
            coupon = await _db.Coupons.AsNoTracking()
                .FirstOrDefaultAsync(c => c.Code.ToUpper() == cart.AppliedCouponCode.ToUpper() && !c.IsDeleted, ct);
        }

        var discount = PricingAndTaxHelper.CalculateDiscount(coupon, subtotal, activeItems);
        var effectiveRatio = subtotal > 0 ? Math.Max(0, (subtotal - discount) / subtotal) : 1m;

        var itemDtos = activeItems.Select(i =>
        {
            var lineRaw = i.ProductVariant.SellingPrice * i.Quantity;
            var lineAfterDiscount = lineRaw * effectiveRatio;
            var tax = PricingAndTaxHelper.CalculateInclusiveTax(lineAfterDiscount, i.ProductVariant.TaxRatePercent);
            var available = i.ProductVariant.Inventory?.AvailableStock ?? 0;
            var img = i.ProductVariant.ImageUrl
                ?? i.ProductVariant.Product.Images.OrderByDescending(im => im.IsPrimary).FirstOrDefault()?.ImageUrl
                ?? "/images/brand/moksha-logo.jpg";

            return new CartItemDto(
                i.Id,
                i.ProductVariant.ProductId,
                i.ProductVariantId,
                i.ProductVariant.Product.Name,
                i.ProductVariant.Product.Slug,
                i.ProductVariant.VariantLabel,
                i.ProductVariant.PackagingType.ToString(),
                i.ProductVariant.Sku,
                img,
                i.Quantity,
                i.ProductVariant.Mrp,
                i.ProductVariant.SellingPrice,
                i.ProductVariant.TaxRatePercent,
                tax,
                lineRaw,
                available,
                available >= i.Quantity
            );
        }).ToList();

        var totalTax = itemDtos.Sum(x => x.TaxAmount);
        var defaultRate = await _db.ShippingRates.AsNoTracking().FirstOrDefaultAsync(r => r.IsActive && !r.IsDeleted, ct);
        decimal shippingEstimate = 0m;
        if (activeItems.Count > 0 && defaultRate is not null)
        {
            var netSubtotal = subtotal - discount;
            shippingEstimate = defaultRate.FreeShippingThreshold.HasValue && netSubtotal >= defaultRate.FreeShippingThreshold.Value
                ? 0m
                : defaultRate.BaseCharge;
        }

        var total = Math.Max(0, subtotal - discount) + shippingEstimate;
        return new CartDto(
            cart.Id,
            discount > 0 ? cart.AppliedCouponCode : null,
            subtotal,
            discount,
            totalTax,
            shippingEstimate,
            total,
            activeItems.Sum(x => x.Quantity),
            itemDtos
        );
    }

    private static CartDto EmptyCart() => new(Guid.Empty, null, 0, 0, 0, 0, 0, 0, Array.Empty<CartItemDto>());
}

public class WishlistService : IWishlistService
{
    private readonly IAppDbContext _db;

    public WishlistService(IAppDbContext db)
    {
        _db = db;
    }

    public async Task<WishlistDto> GetWishlistAsync(Guid? userId, string? guestToken, CancellationToken ct = default)
    {
        var wishlist = await LoadOrCreateAsync(userId, guestToken, false, ct);
        if (wishlist is null) return new WishlistDto(Guid.Empty, Array.Empty<WishlistItemDto>());
        return MapWishlist(wishlist);
    }

    public async Task<WishlistDto> AddItemAsync(Guid? userId, AddWishlistItemDto request, CancellationToken ct = default)
    {
        var productExists = await _db.Products.AnyAsync(p => p.Id == request.ProductId && p.IsActive && !p.IsDeleted, ct);
        if (!productExists) throw new NotFoundException("Product not found.", "product_not_found");

        var wishlist = await LoadOrCreateAsync(userId, request.GuestToken, true, ct)
            ?? throw new DomainException("Wishlist identity required.", "wishlist_identity_required");

        if (!wishlist.Items.Any(i => i.ProductId == request.ProductId && !i.IsDeleted))
        {
            wishlist.Items.Add(new WishlistItem
            {
                WishlistId = wishlist.Id,
                ProductId = request.ProductId,
                PreferredVariantId = request.PreferredVariantId
            });
            await _db.SaveChangesAsync(ct);
        }

        return await GetWishlistAsync(userId, request.GuestToken, ct);
    }

    public async Task<WishlistDto> RemoveItemAsync(Guid? userId, Guid itemId, string? guestToken, CancellationToken ct = default)
    {
        var wishlist = await LoadOrCreateAsync(userId, guestToken, false, ct);
        if (wishlist is null) return new WishlistDto(Guid.Empty, Array.Empty<WishlistItemDto>());

        var item = wishlist.Items.FirstOrDefault(i => i.Id == itemId || i.ProductId == itemId);
        if (item is not null)
        {
            _db.WishlistItems.Remove(item);
            await _db.SaveChangesAsync(ct);
        }

        return await GetWishlistAsync(userId, guestToken, ct);
    }

    public async Task MergeGuestWishlistAsync(Guid userId, string guestToken, CancellationToken ct = default)
    {
        if (string.IsNullOrWhiteSpace(guestToken)) return;
        var guest = await LoadOrCreateAsync(null, guestToken, false, ct);
        if (guest is null || guest.Items.Count == 0) return;

        var userWishlist = await LoadOrCreateAsync(userId, null, true, ct)!;
        foreach (var item in guest.Items)
        {
            if (!userWishlist!.Items.Any(x => x.ProductId == item.ProductId))
            {
                userWishlist.Items.Add(new WishlistItem
                {
                    WishlistId = userWishlist.Id,
                    ProductId = item.ProductId,
                    PreferredVariantId = item.PreferredVariantId
                });
            }
        }
        _db.Wishlists.Remove(guest);
        await _db.SaveChangesAsync(ct);
    }

    private async Task<Wishlist?> LoadOrCreateAsync(Guid? userId, string? guestToken, bool create, CancellationToken ct)
    {
        IQueryable<Wishlist> query = _db.Wishlists
            .Include(w => w.Items)
                .ThenInclude(i => i.Product)
                    .ThenInclude(p => p.Category)
            .Include(w => w.Items)
                .ThenInclude(i => i.Product)
                    .ThenInclude(p => p.Images)
            .Include(w => w.Items)
                .ThenInclude(i => i.Product)
                    .ThenInclude(p => p.Variants)
                        .ThenInclude(v => v.Inventory);

        Wishlist? wishlist = null;
        if (userId.HasValue)
            wishlist = await query.FirstOrDefaultAsync(w => w.UserId == userId.Value && !w.IsDeleted, ct);
        else if (!string.IsNullOrWhiteSpace(guestToken))
            wishlist = await query.FirstOrDefaultAsync(w => w.GuestToken == guestToken && !w.IsDeleted, ct);

        if (wishlist is null && create && (userId.HasValue || !string.IsNullOrWhiteSpace(guestToken)))
        {
            wishlist = new Wishlist { UserId = userId, GuestToken = userId.HasValue ? null : guestToken };
            _db.Wishlists.Add(wishlist);
            await _db.SaveChangesAsync(ct);
        }

        return wishlist;
    }

    private static WishlistDto MapWishlist(Wishlist w)
    {
        var items = w.Items.Where(i => !i.IsDeleted && !i.Product.IsDeleted).Select(i =>
        {
            var variant = (i.PreferredVariantId.HasValue
                    ? i.Product.Variants.FirstOrDefault(v => v.Id == i.PreferredVariantId.Value)
                    : null)
                ?? i.Product.Variants.OrderBy(v => v.DisplayOrder).FirstOrDefault();

            var img = i.Product.Images.OrderByDescending(im => im.IsPrimary).FirstOrDefault()?.ImageUrl
                ?? "/images/brand/moksha-logo.jpg";

            return new WishlistItemDto(
                i.Id,
                i.ProductId,
                i.Product.Name,
                i.Product.Slug,
                i.Product.Category.Name,
                img,
                variant?.Id,
                variant?.VariantLabel,
                variant?.SellingPrice ?? 0m,
                variant?.Mrp,
                i.Product.Variants.Any(v => v.IsActive && (v.Inventory?.AvailableStock ?? 0) > 0)
            );
        }).ToList();

        return new WishlistDto(w.Id, items);
    }
}
