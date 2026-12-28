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

[Route("api/v1/orders")]
public class OrdersController : BaseApiController
{
    private readonly ICheckoutAndOrderService _orders;
    private readonly IAppDbContext _db;

    public OrdersController(ICheckoutAndOrderService orders, IAppDbContext db)
    {
        _orders = orders;
        _db = db;
    }

    [Authorize]
    [HttpGet]
    public async Task<ActionResult<ApiResponse<IReadOnlyList<OrderSummaryDto>>>> GetMyOrders(CancellationToken ct)
    {
        if (!CurrentUserId.HasValue) throw new UnauthorizedDomainException("Not authenticated.");
        var items = await _orders.GetUserOrdersAsync(CurrentUserId.Value, ct);
        return Ok(ApiResponse<IReadOnlyList<OrderSummaryDto>>.Ok(items));
    }

    [HttpGet("{id:guid}")]
    public async Task<ActionResult<ApiResponse<OrderDetailDto>>> GetOrderDetail(Guid id, [FromQuery] string? orderNumber, CancellationToken ct)
    {
        var detail = await _orders.GetOrderDetailAsync(id, CurrentUserId, IsAdminUser, orderNumber, ct);
        return Ok(ApiResponse<OrderDetailDto>.Ok(detail));
    }

    [HttpGet("track/{orderNumber}")]
    public async Task<ActionResult<ApiResponse<OrderDetailDto>>> TrackByOrderNumber(string orderNumber, [FromQuery] string? contact, CancellationToken ct)
    {
        var detail = await _orders.TrackOrderByNumberAsync(orderNumber, contact, CurrentUserId, IsAdminUser, ct);
        return Ok(ApiResponse<OrderDetailDto>.Ok(detail));
    }

    [HttpGet("{id:guid}/track")]
    public async Task<ActionResult<ApiResponse<OrderDetailDto>>> TrackById(Guid id, [FromQuery] string? orderNumber, CancellationToken ct)
    {
        var detail = await _orders.GetOrderDetailAsync(id, CurrentUserId, IsAdminUser, orderNumber, ct);
        return Ok(ApiResponse<OrderDetailDto>.Ok(detail));
    }

    [Authorize]
    [HttpPost("{id:guid}/cancel")]
    public async Task<ActionResult<ApiResponse<OrderDetailDto>>> CancelOrder(Guid id, [FromBody] CancelOrderRequestDto request, CancellationToken ct)
    {
        var detail = await _orders.CancelOrderAsync(id, CurrentUserId, IsAdminUser, request, ct);
        return Ok(ApiResponse<OrderDetailDto>.Ok(detail, "Order cancelled."));
    }

    [Authorize]
    [HttpPost("{id:guid}/return")]
    public async Task<ActionResult<ApiResponse<string>>> RequestReturn(Guid id, [FromBody] ReturnRequestCreateDto request, CancellationToken ct)
    {
        if (!CurrentUserId.HasValue) throw new UnauthorizedDomainException("Not authenticated.");
        var order = await _db.Orders.FirstOrDefaultAsync(o => o.Id == id && !o.IsDeleted, ct)
            ?? throw new NotFoundException("Order not found.");

        if (order.UserId != CurrentUserId.Value)
            throw new ForbiddenDomainException("You cannot request a return for this order.");

        if (order.OrderStatus != OrderStatus.Delivered)
            throw new DomainException("Returns can only be requested for delivered orders.", "return_not_eligible");

        order.OrderStatus = OrderStatus.ReturnRequested;
        _db.ReturnRequests.Add(new ReturnRequest
        {
            OrderId = order.Id,
            UserId = CurrentUserId,
            Reason = request.Reason,
            Description = request.Description,
            RequestedRefundAmount = order.TotalAmount,
            Status = ReturnStatus.Requested
        });
        _db.OrderStatusHistories.Add(new OrderStatusHistory
        {
            OrderId = order.Id,
            FromStatus = OrderStatus.Delivered,
            ToStatus = OrderStatus.ReturnRequested,
            Notes = request.Reason,
            ChangedByUserId = CurrentUserId,
            ChangedByName = "Customer"
        });
        await _db.SaveChangesAsync(ct);

        return Ok(ApiResponse<string>.Ok("requested", "Return request submitted for review."));
    }

    [HttpGet("{id:guid}/invoice")]
    public async Task<IActionResult> DownloadInvoice(Guid id, [FromQuery] string? orderNumber, CancellationToken ct)
    {
        var html = await _orders.GenerateInvoiceHtmlAsync(id, CurrentUserId, IsAdminUser, orderNumber, ct);
        Response.Headers["Content-Security-Policy"] = "default-src 'none'; style-src 'unsafe-inline'; script-src 'unsafe-inline'; img-src 'self' data: https:;";
        return Content(html, "text/html; charset=utf-8");
    }
}
