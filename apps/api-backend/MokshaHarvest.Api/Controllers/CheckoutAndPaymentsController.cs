using FluentValidation;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;
using MokshaHarvest.Application.Common;
using MokshaHarvest.Application.DTOs;
using MokshaHarvest.Application.Interfaces;

namespace MokshaHarvest.Api.Controllers;

[Route("api/v1")]
public class CheckoutAndPaymentsController : BaseApiController
{
    private readonly ICheckoutAndOrderService _checkout;

    public CheckoutAndPaymentsController(ICheckoutAndOrderService checkout)
    {
        _checkout = checkout;
    }

    [HttpPost("checkout/shipping")]
    public async Task<ActionResult<ApiResponse<ShippingCheckResponseDto>>> CheckShipping(
        [FromBody] ShippingCheckRequestDto request,
        CancellationToken ct)
    {
        var result = await _checkout.CheckShippingAsync(request, ct);
        return Ok(ApiResponse<ShippingCheckResponseDto>.Ok(result));
    }

    [HttpPost("checkout/validate")]
    public async Task<ActionResult<ApiResponse<CheckoutSummaryDto>>> ValidateCheckout(
        [FromBody] CheckoutValidateRequestDto request,
        CancellationToken ct)
    {
        var token = ResolveGuestToken(request.GuestToken);
        var summary = await _checkout.ValidateCheckoutAsync(CurrentUserId, request with { GuestToken = token }, ct);
        return Ok(ApiResponse<CheckoutSummaryDto>.Ok(summary));
    }

    [HttpPost("checkout/place-order")]
    [EnableRateLimiting("checkout")]
    public async Task<ActionResult<ApiResponse<PlaceOrderResponseDto>>> PlaceOrder(
        [FromBody] PlaceOrderRequestDto request,
        [FromServices] IValidator<PlaceOrderRequestDto> validator,
        CancellationToken ct)
    {
        await validator.ValidateAndThrowAsync(request, ct);
        var token = ResolveGuestToken(request.GuestToken);
        var response = await _checkout.PlaceOrderAsync(CurrentUserId, request with { GuestToken = token }, ct);
        return Ok(ApiResponse<PlaceOrderResponseDto>.Ok(response, "Order placed."));
    }

    [HttpPost("payments/create-order")]
    public async Task<ActionResult<ApiResponse<PlaceOrderResponseDto>>> CreatePaymentOrder(
        [FromBody] CreatePaymentOrderRequestDto request,
        [FromQuery] string? guestEmail,
        CancellationToken ct)
    {
        var res = await _checkout.CreatePaymentOrderForExistingOrderAsync(CurrentUserId, request.OrderId, guestEmail, ct);
        return Ok(ApiResponse<PlaceOrderResponseDto>.Ok(res));
    }

    [HttpPost("payments/verify")]
    public async Task<ActionResult<ApiResponse<OrderDetailDto>>> VerifyPayment(
        [FromBody] VerifyPaymentRequestDto request,
        CancellationToken ct)
    {
        var detail = await _checkout.VerifyPaymentAsync(request, ct);
        return Ok(ApiResponse<OrderDetailDto>.Ok(detail, "Payment verified and order confirmed."));
    }

    [HttpPost("payments/webhook")]
    public async Task<IActionResult> RazorpayWebhook(CancellationToken ct)
    {
        using var reader = new StreamReader(Request.Body);
        var rawPayload = await reader.ReadToEndAsync(ct);
        var sig = Request.Headers["X-Razorpay-Signature"].FirstOrDefault() ?? string.Empty;

        await _checkout.ProcessRazorpayWebhookAsync(rawPayload, sig, ct);
        return Ok(new { status = "ok" });
    }
}
