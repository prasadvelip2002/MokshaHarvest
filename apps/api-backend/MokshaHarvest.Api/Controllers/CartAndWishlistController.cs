using Microsoft.AspNetCore.Mvc;
using MokshaHarvest.Application.Common;
using MokshaHarvest.Application.DTOs;
using MokshaHarvest.Application.Interfaces;

namespace MokshaHarvest.Api.Controllers;

[Route("api/v1")]
public class CartAndWishlistController : BaseApiController
{
    private readonly ICartService _cart;
    private readonly IWishlistService _wishlist;

    public CartAndWishlistController(ICartService cart, IWishlistService wishlist)
    {
        _cart = cart;
        _wishlist = wishlist;
    }

    [HttpGet("cart")]
    public async Task<ActionResult<ApiResponse<CartDto>>> GetCart([FromQuery] string? guestToken, CancellationToken ct)
    {
        var dto = await _cart.GetCartAsync(CurrentUserId, ResolveGuestToken(guestToken), ct);
        return Ok(ApiResponse<CartDto>.Ok(dto));
    }

    [HttpPost("cart/items")]
    public async Task<ActionResult<ApiResponse<CartDto>>> AddCartItem([FromBody] AddToCartRequestDto request, CancellationToken ct)
    {
        var token = ResolveGuestToken(request.GuestToken);
        var dto = await _cart.AddItemAsync(CurrentUserId, request with { GuestToken = token }, ct);
        return Ok(ApiResponse<CartDto>.Ok(dto, "Item added to cart."));
    }

    [HttpPut("cart/items/{id:guid}")]
    public async Task<ActionResult<ApiResponse<CartDto>>> UpdateCartItem(Guid id, [FromBody] UpdateCartItemRequestDto request, CancellationToken ct)
    {
        var token = ResolveGuestToken(request.GuestToken);
        var dto = await _cart.UpdateItemQuantityAsync(CurrentUserId, id, request with { GuestToken = token }, ct);
        return Ok(ApiResponse<CartDto>.Ok(dto, "Cart updated."));
    }

    [HttpDelete("cart/items/{id:guid}")]
    public async Task<ActionResult<ApiResponse<CartDto>>> RemoveCartItem(Guid id, [FromQuery] string? guestToken, CancellationToken ct)
    {
        var dto = await _cart.RemoveItemAsync(CurrentUserId, id, ResolveGuestToken(guestToken), ct);
        return Ok(ApiResponse<CartDto>.Ok(dto, "Item removed from cart."));
    }

    [HttpPost("cart/coupon")]
    public async Task<ActionResult<ApiResponse<CartDto>>> ApplyCoupon([FromBody] ApplyCouponRequestDto request, CancellationToken ct)
    {
        var token = ResolveGuestToken(request.GuestToken);
        var dto = await _cart.ApplyCouponAsync(CurrentUserId, request with { GuestToken = token }, ct);
        return Ok(ApiResponse<CartDto>.Ok(dto, "Coupon applied."));
    }

    [HttpDelete("cart/coupon")]
    public async Task<ActionResult<ApiResponse<CartDto>>> RemoveCoupon([FromQuery] string? guestToken, CancellationToken ct)
    {
        var dto = await _cart.RemoveCouponAsync(CurrentUserId, ResolveGuestToken(guestToken), ct);
        return Ok(ApiResponse<CartDto>.Ok(dto, "Coupon removed."));
    }

    [HttpGet("wishlist")]
    public async Task<ActionResult<ApiResponse<WishlistDto>>> GetWishlist([FromQuery] string? guestToken, CancellationToken ct)
    {
        var dto = await _wishlist.GetWishlistAsync(CurrentUserId, ResolveGuestToken(guestToken), ct);
        return Ok(ApiResponse<WishlistDto>.Ok(dto));
    }

    [HttpPost("wishlist/items")]
    public async Task<ActionResult<ApiResponse<WishlistDto>>> AddWishlistItem([FromBody] AddWishlistItemDto request, CancellationToken ct)
    {
        var token = ResolveGuestToken(request.GuestToken);
        var dto = await _wishlist.AddItemAsync(CurrentUserId, request with { GuestToken = token }, ct);
        return Ok(ApiResponse<WishlistDto>.Ok(dto, "Added to wishlist."));
    }

    [HttpDelete("wishlist/items/{id:guid}")]
    public async Task<ActionResult<ApiResponse<WishlistDto>>> RemoveWishlistItem(Guid id, [FromQuery] string? guestToken, CancellationToken ct)
    {
        var dto = await _wishlist.RemoveItemAsync(CurrentUserId, id, ResolveGuestToken(guestToken), ct);
        return Ok(ApiResponse<WishlistDto>.Ok(dto, "Removed from wishlist."));
    }
}
