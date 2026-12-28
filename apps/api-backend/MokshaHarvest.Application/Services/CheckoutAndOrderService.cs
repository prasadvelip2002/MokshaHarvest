using System.Security.Cryptography;
using System.Text;
using System.Text.Json;
using Microsoft.EntityFrameworkCore;
using MokshaHarvest.Application.DTOs;
using MokshaHarvest.Application.Interfaces;
using MokshaHarvest.Domain.Entities;
using MokshaHarvest.Domain.Enums;
using MokshaHarvest.Domain.Exceptions;

namespace MokshaHarvest.Application.Services;

public class CheckoutAndOrderService : ICheckoutAndOrderService
{
    private readonly IAppDbContext _db;
    private readonly IPaymentGatewayService _paymentGateway;
    private readonly IWhatsAppService _whatsAppService;
    private readonly IEmailService _emailService;
    private readonly ICatalogueCacheInvalidator? _cacheInvalidator;

    private static readonly JsonSerializerOptions JsonOpts = new(JsonSerializerDefaults.Web);

    public CheckoutAndOrderService(
        IAppDbContext db,
        IPaymentGatewayService paymentGateway,
        IWhatsAppService whatsAppService,
        IEmailService emailService,
        ICatalogueCacheInvalidator? cacheInvalidator = null)
    {
        _db = db;
        _paymentGateway = paymentGateway;
        _whatsAppService = whatsAppService;
        _emailService = emailService;
        _cacheInvalidator = cacheInvalidator;
    }

    public async Task<ShippingCheckResponseDto> CheckShippingAsync(ShippingCheckRequestDto request, CancellationToken ct = default)
    {
        var pin = (request.PinCode ?? string.Empty).Trim();
        if (pin.Length != 6 || !pin.All(char.IsDigit))
        {
            return new ShippingCheckResponseDto(false, false, 0m, null, 0, 0, "Invalid PIN", "Please enter a valid 6-digit Indian PIN code.");
        }

        var zones = await _db.ShippingZones
            .AsNoTracking()
            .Include(z => z.Rates.Where(r => r.IsActive && !r.IsDeleted))
            .Where(z => !z.IsDeleted)
            .ToListAsync(ct);

        var matchedZone = MatchShippingZone(zones, pin, request.State);
        if (matchedZone is null || !matchedZone.IsServiceable)
        {
            return new ShippingCheckResponseDto(false, false, 0m, null, 0, 0, "Unserviceable", "Delivery is currently unavailable for this PIN code.");
        }

        var rate = matchedZone.Rates.FirstOrDefault();
        var codSetting = await _db.StoreSettings.AsNoTracking()
            .FirstOrDefaultAsync(s => s.Key == "Payments:CodEnabled", ct);
        var globalCodEnabled = codSetting is null || !bool.TryParse(codSetting.Value, out var parsed) || parsed;

        decimal charge = 0m;
        decimal? freeThreshold = rate?.FreeShippingThreshold;
        if (rate is not null)
        {
            if (freeThreshold.HasValue && request.OrderSubtotal >= freeThreshold.Value)
            {
                charge = 0m;
            }
            else
            {
                var extraKg = Math.Max(0m, Math.Ceiling(request.TotalWeightKg) - 1m);
                charge = rate.BaseCharge + extraKg * rate.PerKgExtraCharge;
            }
        }

        var codAvailable = matchedZone.IsCodAvailable && globalCodEnabled;
        var message = freeThreshold.HasValue && charge == 0m
            ? $"Free shipping unlocked! Estimated delivery in {matchedZone.EstimatedDaysMin}-{matchedZone.EstimatedDaysMax} business days."
            : $"Deliverable in {matchedZone.EstimatedDaysMin}-{matchedZone.EstimatedDaysMax} business days.";

        return new ShippingCheckResponseDto(
            true,
            codAvailable,
            charge,
            freeThreshold,
            matchedZone.EstimatedDaysMin,
            matchedZone.EstimatedDaysMax,
            matchedZone.Name,
            message
        );
    }

    public async Task<CheckoutSummaryDto> ValidateCheckoutAsync(Guid? userId, CheckoutValidateRequestDto request, CancellationToken ct = default)
    {
        var cart = await LoadCartWithItemsAsync(userId, request.GuestToken, ct);
        if (cart is null || cart.Items.Count == 0)
            throw new DomainException("Your shopping cart is empty.", "empty_cart");

        var warnings = new List<string>();
        var activeItems = cart.Items.Where(i => !i.IsDeleted && i.ProductVariant.IsActive).ToList();
        foreach (var item in activeItems)
        {
            var avail = item.ProductVariant.Inventory?.AvailableStock ?? 0;
            if (avail < item.Quantity)
                warnings.Add($"{item.ProductVariant.Product.Name} ({item.ProductVariant.VariantLabel}) only has {avail} units in stock.");
        }

        var subtotal = activeItems.Sum(i => i.ProductVariant.SellingPrice * i.Quantity);
        var totalWeightKg = activeItems.Sum(i => PricingAndTaxHelper.CalculateVariantWeightInKg(i.ProductVariant) * i.Quantity);

        var couponCode = string.IsNullOrWhiteSpace(request.CouponCode) ? cart.AppliedCouponCode : request.CouponCode;
        Coupon? coupon = null;
        if (!string.IsNullOrWhiteSpace(couponCode))
        {
            coupon = await _db.Coupons.AsNoTracking()
                .FirstOrDefaultAsync(c => c.Code.ToUpper() == couponCode.Trim().ToUpper() && !c.IsDeleted, ct);
        }

        var discount = PricingAndTaxHelper.CalculateDiscount(coupon, subtotal, activeItems);
        if (!string.IsNullOrWhiteSpace(couponCode) && discount <= 0)
            warnings.Add($"Coupon '{couponCode}' could not be applied to this order.");

        var shippingCheck = await CheckShippingAsync(
            new ShippingCheckRequestDto(request.PinCode, request.State, Math.Max(0, subtotal - discount), totalWeightKg), ct);

        if (!shippingCheck.IsServiceable)
            warnings.Add(shippingCheck.Message);

        if (request.PaymentMethod == "CashOnDelivery" && !shippingCheck.IsCodAvailable)
            warnings.Add("Cash on Delivery is not available for this location.");

        var effectiveRatio = subtotal > 0 ? Math.Max(0, (subtotal - discount) / subtotal) : 1m;
        var taxAmount = activeItems.Sum(i =>
            PricingAndTaxHelper.CalculateInclusiveTax(i.ProductVariant.SellingPrice * i.Quantity * effectiveRatio, i.ProductVariant.TaxRatePercent));

        var total = Math.Max(0, subtotal - discount) + shippingCheck.ShippingCharge;

        return new CheckoutSummaryDto(
            warnings.Count == 0,
            warnings,
            subtotal,
            discount,
            taxAmount,
            shippingCheck.ShippingCharge,
            total,
            discount > 0 ? coupon?.Code : null,
            shippingCheck.IsCodAvailable,
            shippingCheck.EstimatedDaysMin,
            shippingCheck.EstimatedDaysMax
        );
    }

    public async Task<PlaceOrderResponseDto> PlaceOrderAsync(Guid? userId, PlaceOrderRequestDto request, CancellationToken ct = default)
    {
        var paymentMethod = Enum.Parse<PaymentMethod>(request.PaymentMethod, ignoreCase: true);

        var (order, razorpayOrderId) = await _db.ExecuteInTransactionAsync(async () =>
        {
            var cart = await LoadCartWithItemsAsync(userId, request.GuestToken, ct);
            if (cart is null || cart.Items.Count == 0)
                throw new DomainException("Your cart is empty.", "empty_cart");

            var activeItems = cart.Items.Where(i => !i.IsDeleted && i.ProductVariant.IsActive).ToList();
            if (activeItems.Count == 0)
                throw new DomainException("No purchasable items found in your cart.", "empty_cart");

            var subtotal = activeItems.Sum(i => i.ProductVariant.SellingPrice * i.Quantity);
            var totalWeightKg = activeItems.Sum(i => PricingAndTaxHelper.CalculateVariantWeightInKg(i.ProductVariant) * i.Quantity);

            var couponCode = string.IsNullOrWhiteSpace(request.CouponCode) ? cart.AppliedCouponCode : request.CouponCode;
            Coupon? coupon = null;
            if (!string.IsNullOrWhiteSpace(couponCode))
            {
                coupon = await _db.Coupons.FirstOrDefaultAsync(c => c.Code.ToUpper() == couponCode.Trim().ToUpper() && !c.IsDeleted, ct);
                if (coupon is not null && coupon.UsageLimitPerUser.HasValue && userId.HasValue)
                {
                    var userUses = await _db.CouponUsages.CountAsync(u => u.CouponId == coupon.Id && u.UserId == userId.Value, ct);
                    if (userUses >= coupon.UsageLimitPerUser.Value)
                        throw new DomainException("You have reached the usage limit for this coupon.", "coupon_limit_reached");
                }
            }

            var discount = PricingAndTaxHelper.CalculateDiscount(coupon, subtotal, activeItems);
            var netSubtotal = Math.Max(0, subtotal - discount);

            var shipping = await CheckShippingAsync(
                new ShippingCheckRequestDto(request.ShippingAddress.PinCode, request.ShippingAddress.State, netSubtotal, totalWeightKg), ct);
            if (!shipping.IsServiceable)
                throw new DomainException(shipping.Message, "unserviceable_pincode");
            if (paymentMethod == PaymentMethod.CashOnDelivery && !shipping.IsCodAvailable)
                throw new DomainException("Cash on Delivery is disabled for this PIN code.", "cod_unavailable");

            var effectiveRatio = subtotal > 0 ? netSubtotal / subtotal : 1m;
            var billingAddress = request.SameAsShipping || request.BillingAddress is null
                ? request.ShippingAddress
                : request.BillingAddress;

            var orderNumber = GenerateOrderNumber();
            var createdOrder = new Order
            {
                OrderNumber = orderNumber,
                UserId = userId,
                GuestEmail = request.ShippingAddress.Email.Trim(),
                GuestPhone = request.ShippingAddress.MobileNumber.Trim(),
                OrderStatus = paymentMethod == PaymentMethod.CashOnDelivery ? OrderStatus.Confirmed : OrderStatus.PendingPayment,
                PaymentStatus = PaymentStatus.Pending,
                PaymentMethod = paymentMethod,
                Currency = "INR",
                SubtotalAmount = subtotal,
                DiscountAmount = discount,
                ShippingAmount = shipping.ShippingCharge,
                CouponCode = discount > 0 ? coupon?.Code : null,
                ShippingAddressJson = JsonSerializer.Serialize(request.ShippingAddress, JsonOpts),
                BillingAddressJson = JsonSerializer.Serialize(billingAddress, JsonOpts),
                CustomerNotes = request.CustomerNotes,
                ReservationExpiresAtUtc = paymentMethod == PaymentMethod.Razorpay ? DateTime.UtcNow.AddMinutes(30) : null,
                ConfirmedAtUtc = paymentMethod == PaymentMethod.CashOnDelivery ? DateTime.UtcNow : null
            };

            decimal totalTax = 0m;

            // Atomic stock reservation / deduction inside transaction
            foreach (var item in activeItems)
            {
                var inv = await _db.Inventories
                    .FirstOrDefaultAsync(x => x.ProductVariantId == item.ProductVariantId, ct)
                    ?? throw new ConflictException($"Inventory record missing for SKU {item.ProductVariant.Sku}.", "inventory_missing");

                if (inv.AvailableStock < item.Quantity)
                {
                    throw new ConflictException(
                        $"Insufficient stock for {item.ProductVariant.Product.Name} ({item.ProductVariant.VariantLabel}). Available: {inv.AvailableStock}.",
                        "insufficient_stock");
                }

                inv.AvailableStock -= item.Quantity;
                if (paymentMethod == PaymentMethod.Razorpay)
                {
                    inv.ReservedStock += item.Quantity;
                    _db.InventoryTransactions.Add(new InventoryTransaction
                    {
                        InventoryId = inv.Id,
                        TransactionType = InventoryTransactionType.Reserved,
                        QuantityDelta = -item.Quantity,
                        AvailableAfter = inv.AvailableStock,
                        ReservedAfter = inv.ReservedStock,
                        ReferenceType = "Order",
                        ReferenceId = orderNumber,
                        Notes = "Reserved at checkout pending payment"
                    });
                }
                else
                {
                    item.ProductVariant.Product.TotalSoldCount += item.Quantity;
                    _db.InventoryTransactions.Add(new InventoryTransaction
                    {
                        InventoryId = inv.Id,
                        TransactionType = InventoryTransactionType.Sold,
                        QuantityDelta = -item.Quantity,
                        AvailableAfter = inv.AvailableStock,
                        ReservedAfter = inv.ReservedStock,
                        ReferenceType = "Order",
                        ReferenceId = orderNumber,
                        Notes = "Confirmed COD order"
                    });
                }

                var lineRaw = item.ProductVariant.SellingPrice * item.Quantity;
                var lineTax = PricingAndTaxHelper.CalculateInclusiveTax(lineRaw * effectiveRatio, item.ProductVariant.TaxRatePercent);
                totalTax += lineTax;

                createdOrder.Items.Add(new OrderItem
                {
                    OrderId = createdOrder.Id,
                    ProductId = item.ProductVariant.ProductId,
                    ProductVariantId = item.ProductVariantId,
                    ProductNameSnapshot = item.ProductVariant.Product.Name,
                    VariantLabelSnapshot = item.ProductVariant.VariantLabel,
                    SkuSnapshot = item.ProductVariant.Sku,
                    PackagingTypeSnapshot = item.ProductVariant.PackagingType.ToString(),
                    HsnCodeSnapshot = item.ProductVariant.HsnCode,
                    Quantity = item.Quantity,
                    UnitMrpSnapshot = item.ProductVariant.Mrp,
                    UnitPriceSnapshot = item.ProductVariant.SellingPrice,
                    TaxRatePercentSnapshot = item.ProductVariant.TaxRatePercent,
                    TaxAmountSnapshot = lineTax,
                    LineTotalAmount = lineRaw
                });
            }

            createdOrder.TaxAmount = totalTax;
            createdOrder.TotalAmount = netSubtotal + shipping.ShippingCharge;
            if (paymentMethod == PaymentMethod.CashOnDelivery)
                createdOrder.InventoryFinalized = true;

            createdOrder.StatusHistory.Add(new OrderStatusHistory
            {
                OrderId = createdOrder.Id,
                FromStatus = OrderStatus.PendingPayment,
                ToStatus = createdOrder.OrderStatus,
                Notes = paymentMethod == PaymentMethod.CashOnDelivery ? "COD order placed and confirmed." : "Order created; awaiting online payment.",
                ChangedByUserId = userId,
                ChangedByName = request.ShippingAddress.FullName
            });

            _db.Orders.Add(createdOrder);

            if (coupon is not null && discount > 0)
            {
                coupon.TimesUsed += 1;
                _db.CouponUsages.Add(new CouponUsage
                {
                    CouponId = coupon.Id,
                    OrderId = createdOrder.Id,
                    UserId = userId,
                    CustomerEmail = createdOrder.GuestEmail,
                    DiscountApplied = discount
                });
            }

            string? rzpOrderId = null;
            if (paymentMethod == PaymentMethod.Razorpay)
            {
                var gwResult = await _paymentGateway.CreateOrderAsync(createdOrder.TotalAmount, orderNumber, "INR", ct);
                if (!gwResult.Success)
                    throw new DomainException(gwResult.ErrorMessage ?? "Unable to initialize Razorpay payment.", "payment_init_failed");

                rzpOrderId = gwResult.GatewayOrderId;
                _db.Payments.Add(new Payment
                {
                    OrderId = createdOrder.Id,
                    Gateway = "Razorpay",
                    GatewayOrderId = rzpOrderId,
                    Amount = createdOrder.TotalAmount,
                    Currency = "INR",
                    Status = PaymentStatus.Pending
                });
            }

            _db.CartItems.RemoveRange(activeItems);
            cart.AppliedCouponCode = null;

            await _db.SaveChangesAsync(ct);
            return (createdOrder, rzpOrderId);
        }, ct);

        if (_cacheInvalidator is not null)
            await _cacheInvalidator.InvalidateAllAsync(ct);

        if (paymentMethod == PaymentMethod.CashOnDelivery)
        {
            await DispatchOrderConfirmationAsync(order, request.WhatsAppOptIn, ct);
        }

        return new PlaceOrderResponseDto(
            order.Id,
            order.OrderNumber,
            order.OrderStatus.ToString(),
            order.PaymentStatus.ToString(),
            order.PaymentMethod.ToString(),
            order.TotalAmount,
            order.Currency,
            razorpayOrderId,
            _paymentGateway.PublicKeyId
        );
    }

    public async Task<PlaceOrderResponseDto> CreatePaymentOrderForExistingOrderAsync(Guid? userId, Guid orderId, string? guestEmail, CancellationToken ct = default)
    {
        var order = await _db.Orders.Include(o => o.Payments)
            .FirstOrDefaultAsync(o => o.Id == orderId && !o.IsDeleted, ct)
            ?? throw new NotFoundException("Order not found.", "order_not_found");

        if (userId.HasValue && order.UserId != userId.Value)
            throw new ForbiddenDomainException("You are not authorized to pay for this order.");
        if (!userId.HasValue && !string.Equals(order.GuestEmail, guestEmail, StringComparison.OrdinalIgnoreCase))
            throw new ForbiddenDomainException("Guest verification failed for this order.");

        if (order.PaymentStatus == PaymentStatus.Paid)
            throw new ConflictException("This order has already been paid.", "already_paid");

        var gwResult = await _paymentGateway.CreateOrderAsync(order.TotalAmount, order.OrderNumber, order.Currency, ct);
        if (!gwResult.Success)
            throw new DomainException(gwResult.ErrorMessage ?? "Unable to create Razorpay order.", "payment_init_failed");

        _db.Payments.Add(new Payment
        {
            OrderId = order.Id,
            Gateway = "Razorpay",
            GatewayOrderId = gwResult.GatewayOrderId,
            Amount = order.TotalAmount,
            Currency = order.Currency,
            Status = PaymentStatus.Pending
        });

        await _db.SaveChangesAsync(ct);

        return new PlaceOrderResponseDto(
            order.Id,
            order.OrderNumber,
            order.OrderStatus.ToString(),
            order.PaymentStatus.ToString(),
            order.PaymentMethod.ToString(),
            order.TotalAmount,
            order.Currency,
            gwResult.GatewayOrderId,
            _paymentGateway.PublicKeyId
        );
    }

    public async Task<OrderDetailDto> VerifyPaymentAsync(VerifyPaymentRequestDto request, CancellationToken ct = default)
    {
        if (!_paymentGateway.VerifyPaymentSignature(request.RazorpayOrderId, request.RazorpayPaymentId, request.RazorpaySignature))
        {
            throw new DomainException("Invalid Razorpay payment signature. Payment was not verified.", "invalid_payment_signature", 400);
        }

        var order = await _db.ExecuteInTransactionAsync(async () =>
        {
            var loadedOrder = await _db.Orders
                .Include(o => o.Items)
                .Include(o => o.Payments)
                .Include(o => o.StatusHistory)
                .FirstOrDefaultAsync(o => o.Id == request.OrderId && !o.IsDeleted, ct)
                ?? throw new NotFoundException("Order not found.", "order_not_found");

            var payment = loadedOrder.Payments.FirstOrDefault(p => p.GatewayOrderId == request.RazorpayOrderId)
                ?? throw new NotFoundException("Payment record not found for Razorpay order.", "payment_not_found");

            if (payment.Status != PaymentStatus.Paid)
            {
                payment.GatewayPaymentId = request.RazorpayPaymentId;
                payment.GatewaySignature = request.RazorpaySignature;
                payment.Status = PaymentStatus.Paid;
                payment.PaidAtUtc = DateTime.UtcNow;

                _db.PaymentTransactions.Add(new PaymentTransaction
                {
                    PaymentId = payment.Id,
                    TransactionType = "Capture",
                    GatewayTransactionId = request.RazorpayPaymentId,
                    Amount = payment.Amount,
                    Status = "Paid"
                });

                await FinalizeOrderAfterPaymentAsync(loadedOrder, "Payment verified via Razorpay signature.", ct);
                await _db.SaveChangesAsync(ct);
            }

            return loadedOrder;
        }, ct);

        await DispatchOrderConfirmationAsync(order, optInWhatsApp: true, ct);

        return await GetOrderDetailAsync(order.Id, order.UserId, true, order.OrderNumber, ct);
    }

    public async Task ProcessRazorpayWebhookAsync(string rawPayload, string signatureHeader, CancellationToken ct = default)
    {
        var isSignatureValid = _paymentGateway.VerifyWebhookSignature(rawPayload, signatureHeader);
        var payloadHash = Convert.ToHexString(SHA256.HashData(Encoding.UTF8.GetBytes(rawPayload)));

        using var doc = JsonDocument.Parse(rawPayload);
        var root = doc.RootElement;
        var eventType = root.TryGetProperty("event", out var evEl) ? evEl.GetString() ?? "unknown" : "unknown";
        var eventId = root.TryGetProperty("id", out var idEl) ? idEl.GetString() ?? payloadHash : payloadHash;

        // Idempotency check
        var existingWebhook = await _db.PaymentWebhooks
            .FirstOrDefaultAsync(w => w.EventId == eventId || w.PayloadHash == payloadHash, ct);
        if (existingWebhook is not null && existingWebhook.IsProcessed)
            return;

        var webhook = existingWebhook ?? new PaymentWebhook
        {
            Gateway = "Razorpay",
            EventId = eventId,
            EventType = eventType,
            PayloadHash = payloadHash,
            PayloadJson = rawPayload,
            IsSignatureValid = isSignatureValid
        };

        if (existingWebhook is null) _db.PaymentWebhooks.Add(webhook);

        if (!isSignatureValid)
        {
            webhook.ErrorMessage = "Invalid webhook signature";
            await _db.SaveChangesAsync(ct);
            throw new UnauthorizedDomainException("Invalid Razorpay webhook signature.", "invalid_webhook_signature");
        }

        try
        {
            if (root.TryGetProperty("payload", out var payloadEl) &&
                payloadEl.TryGetProperty("payment", out var paymentWrap) &&
                paymentWrap.TryGetProperty("entity", out var paymentEntity))
            {
                var rzpOrderId = paymentEntity.TryGetProperty("order_id", out var oidEl) ? oidEl.GetString() : null;
                var rzpPaymentId = paymentEntity.TryGetProperty("id", out var pidEl) ? pidEl.GetString() : null;
                var method = paymentEntity.TryGetProperty("method", out var mEl) ? mEl.GetString() : null;

                if (!string.IsNullOrWhiteSpace(rzpOrderId))
                {
                    var payment = await _db.Payments
                        .Include(p => p.Order)
                            .ThenInclude(o => o.Items)
                        .Include(p => p.Order)
                            .ThenInclude(o => o.StatusHistory)
                        .FirstOrDefaultAsync(p => p.GatewayOrderId == rzpOrderId, ct);

                    if (payment is not null)
                    {
                        if (eventType is "payment.captured" or "order.paid")
                        {
                            if (payment.Status != PaymentStatus.Paid)
                            {
                                payment.GatewayPaymentId = rzpPaymentId;
                                payment.Status = PaymentStatus.Paid;
                                payment.MethodDetails = method;
                                payment.PaidAtUtc = DateTime.UtcNow;

                                _db.PaymentTransactions.Add(new PaymentTransaction
                                {
                                    PaymentId = payment.Id,
                                    TransactionType = eventType,
                                    GatewayTransactionId = rzpPaymentId ?? rzpOrderId,
                                    Amount = payment.Amount,
                                    Status = "Paid",
                                    RawPayloadSanitizedJson = $"{{\"event\":\"{eventType}\",\"method\":\"{method}\"}}"
                                });

                                await FinalizeOrderAfterPaymentAsync(payment.Order, $"Payment confirmed via Razorpay webhook ({eventType}).", ct);
                            }
                        }
                        else if (eventType == "payment.failed" && payment.Status == PaymentStatus.Pending)
                        {
                            payment.Status = PaymentStatus.Failed;
                            payment.FailureReason = paymentEntity.TryGetProperty("error_description", out var errEl)
                                ? errEl.GetString()
                                : "Payment failed";
                            payment.Order.PaymentStatus = PaymentStatus.Failed;
                            await ReleaseOrderReservedStockAsync(payment.Order, "Released due to payment.failed webhook", ct);
                        }
                    }
                }
            }

            webhook.IsProcessed = true;
            webhook.ProcessedAtUtc = DateTime.UtcNow;
            await _db.SaveChangesAsync(ct);
            if (_cacheInvalidator is not null)
                await _cacheInvalidator.InvalidateAllAsync(ct);
        }
        catch (Exception ex)
        {
            webhook.ErrorMessage = ex.Message;
            await _db.SaveChangesAsync(ct);
            throw;
        }
    }

    public async Task<IReadOnlyList<OrderSummaryDto>> GetUserOrdersAsync(Guid userId, CancellationToken ct = default)
    {
        var orders = await _db.Orders
            .AsNoTracking()
            .Include(o => o.Items)
            .Where(o => o.UserId == userId && !o.IsDeleted)
            .OrderByDescending(o => o.CreatedAtUtc)
            .ToListAsync(ct);

        if (orders.Count == 0)
            return [];

        var productIds = orders
            .SelectMany(o => o.Items)
            .Select(i => i.ProductId)
            .Distinct()
            .ToList();

        var productMeta = await _db.Products
            .AsNoTracking()
            .Include(p => p.Images)
            .Where(p => productIds.Contains(p.Id))
            .ToDictionaryAsync(
                p => p.Id,
                p => (
                    Slug: p.Slug,
                    ImageUrl: p.Images
                        .OrderByDescending(img => img.IsPrimary)
                        .ThenBy(img => img.DisplayOrder)
                        .Select(img => img.ImageUrl)
                        .FirstOrDefault()
                ),
                ct);

        return orders.Select(o => new OrderSummaryDto(
            o.Id,
            o.OrderNumber,
            o.OrderStatus.ToString(),
            o.PaymentStatus.ToString(),
            o.PaymentMethod.ToString(),
            o.TotalAmount,
            o.Items.Sum(i => i.Quantity),
            o.CreatedAtUtc,
            o.Items.Select(i =>
            {
                var meta = productMeta.GetValueOrDefault(i.ProductId);
                return new OrderItemPreviewDto(
                    i.ProductId,
                    i.ProductVariantId,
                    i.ProductNameSnapshot,
                    meta.Slug ?? string.Empty,
                    i.VariantLabelSnapshot,
                    i.Quantity,
                    i.LineTotalAmount,
                    meta.ImageUrl
                );
            }).ToList()
        )).ToList();
    }

    public async Task<OrderDetailDto> GetOrderDetailAsync(Guid orderId, Guid? userId, bool isAdmin, string? guestOrderNumber = null, CancellationToken ct = default)
    {
        var order = await _db.Orders
            .AsNoTracking()
            .Include(o => o.Items)
            .Include(o => o.StatusHistory.OrderBy(h => h.CreatedAtUtc))
            .Include(o => o.Shipment)
            .FirstOrDefaultAsync(o => o.Id == orderId && !o.IsDeleted, ct)
            ?? throw new NotFoundException("Order not found.", "order_not_found");

        if (!isAdmin)
        {
            if (userId.HasValue && order.UserId != userId.Value &&
                !string.Equals(order.OrderNumber, guestOrderNumber, StringComparison.OrdinalIgnoreCase))
            {
                throw new ForbiddenDomainException("You do not have permission to view this order.");
            }
            if (!userId.HasValue && !string.Equals(order.OrderNumber, guestOrderNumber, StringComparison.OrdinalIgnoreCase))
            {
                throw new ForbiddenDomainException("Please verify your order number to view details.");
            }
        }

        return MapOrderDetail(order);
    }

    public async Task<OrderDetailDto> TrackOrderByNumberAsync(string orderNumber, string? emailOrPhone = null, Guid? userId = null, bool isAdmin = false, CancellationToken ct = default)
    {
        var normalized = orderNumber.Trim().ToUpperInvariant();
        var order = await _db.Orders
            .AsNoTracking()
            .Include(o => o.Items)
            .Include(o => o.StatusHistory.OrderBy(h => h.CreatedAtUtc))
            .Include(o => o.Shipment)
            .FirstOrDefaultAsync(o => o.OrderNumber.ToUpper() == normalized && !o.IsDeleted, ct)
            ?? throw new NotFoundException($"Order '{orderNumber}' was not found.", "order_not_found");

        var isOwnerOrAdmin = isAdmin || (userId.HasValue && order.UserId == userId.Value);
        if (!isOwnerOrAdmin)
        {
            if (string.IsNullOrWhiteSpace(emailOrPhone))
                throw new ForbiddenDomainException("Please enter the email address or phone number used for this order to view tracking details.");

            var probe = emailOrPhone.Trim();
            var matchesEmail = string.Equals(order.GuestEmail, probe, StringComparison.OrdinalIgnoreCase);
            var probeDigits = new string(probe.Where(char.IsDigit).ToArray());
            var phoneDigits = new string(order.GuestPhone.Where(char.IsDigit).ToArray());
            var matchesPhone = probeDigits.Length >= 10 && phoneDigits.EndsWith(probeDigits[^10..], StringComparison.Ordinal);

            if (!matchesEmail && !matchesPhone)
                throw new ForbiddenDomainException("Order number does not match the provided email or phone number.");
        }

        return MapOrderDetail(order);
    }

    public async Task<OrderDetailDto> CancelOrderAsync(Guid orderId, Guid? userId, bool isAdmin, CancelOrderRequestDto request, CancellationToken ct = default)
    {
        var order = await _db.ExecuteInTransactionAsync(async () =>
        {
            var loadedOrder = await _db.Orders
                .Include(o => o.Items)
                .Include(o => o.StatusHistory)
                .FirstOrDefaultAsync(o => o.Id == orderId && !o.IsDeleted, ct)
                ?? throw new NotFoundException("Order not found.", "order_not_found");

            if (!isAdmin && (!userId.HasValue || loadedOrder.UserId != userId.Value))
                throw new ForbiddenDomainException("You cannot cancel this order.");

            if (loadedOrder.OrderStatus is OrderStatus.Shipped or OrderStatus.OutForDelivery or OrderStatus.Delivered or OrderStatus.Cancelled or OrderStatus.Returned)
                throw new DomainException($"Order cannot be cancelled while in '{loadedOrder.OrderStatus}' status.", "cancellation_not_allowed");

            var prevStatus = loadedOrder.OrderStatus;
            loadedOrder.OrderStatus = OrderStatus.Cancelled;
            loadedOrder.CancellationReason = request.Reason;
            loadedOrder.UpdatedAtUtc = DateTime.UtcNow;

            loadedOrder.StatusHistory.Add(new OrderStatusHistory
            {
                OrderId = loadedOrder.Id,
                FromStatus = prevStatus,
                ToStatus = OrderStatus.Cancelled,
                Notes = request.Reason,
                ChangedByUserId = userId,
                ChangedByName = isAdmin ? "Admin" : "Customer"
            });

            await ReleaseOrderReservedStockAsync(loadedOrder, $"Order cancelled: {request.Reason}", ct);
            await _db.SaveChangesAsync(ct);
            return loadedOrder;
        }, ct);

        if (_cacheInvalidator is not null)
            await _cacheInvalidator.InvalidateAllAsync(ct);

        await _whatsAppService.SendTemplateNotificationAsync(
            order.Id,
            order.GuestPhone,
            "order_cancelled",
            new Dictionary<string, string> { ["orderNumber"] = order.OrderNumber, ["reason"] = request.Reason },
            ct);

        return await GetOrderDetailAsync(order.Id, userId, true, order.OrderNumber, ct);
    }

    public async Task<string> GenerateInvoiceHtmlAsync(Guid orderId, Guid? userId, bool isAdmin, string? guestOrderNumber = null, CancellationToken ct = default)
    {
        var detail = await GetOrderDetailAsync(orderId, userId, isAdmin, guestOrderNumber, ct);
        var settings = await _db.StoreSettings.AsNoTracking().ToDictionaryAsync(s => s.Key, s => s.Value, ct);
        var fssaiRaw = settings.GetValueOrDefault("Compliance:FssaiLicenseNumber", "");
        var gstinRaw = settings.GetValueOrDefault("Compliance:Gstin", "");
        var addressRaw = settings.GetValueOrDefault("Business:Address", "");
        var fssai = string.IsNullOrWhiteSpace(fssaiRaw) ? "Pending Configuration" : fssaiRaw;
        var gstin = string.IsNullOrWhiteSpace(gstinRaw) ? "Pending Configuration" : gstinRaw;
        var address = string.IsNullOrWhiteSpace(addressRaw) ? "Pending Configuration" : addressRaw;

        var rows = string.Join("\n", detail.Items.Select(i =>
            $"<tr><td>{WebEncode(i.ProductName)} ({WebEncode(i.VariantLabel)})<br/><small>SKU: {WebEncode(i.Sku)}</small></td>" +
            $"<td style='text-align:center'>{i.Quantity}</td>" +
            $"<td style='text-align:right'>₹{i.UnitPrice:F2}</td>" +
            $"<td style='text-align:right'>{i.TaxRatePercent:F1}% (₹{i.TaxAmount:F2})</td>" +
            $"<td style='text-align:right'>₹{i.LineTotalAmount:F2}</td></tr>"));

        var addr2 = detail.ShippingAddress.AddressLine2 ?? string.Empty;
        return $$"""
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <title>Invoice {{WebEncode(detail.OrderNumber)}} - Moksha Harvest</title>
  <style>
    body { font-family: 'Segoe UI', Arial, sans-serif; color: #202B23; background: #fff; margin: 32px; }
    .header { display: flex; justify-content: space-between; border-bottom: 2px solid #0B3825; padding-bottom: 16px; }
    h1 { color: #0B3825; margin: 0; font-family: Georgia, serif; }
    table { width: 100%; border-collapse: collapse; margin-top: 24px; }
    th, td { border-bottom: 1px solid #E5DFD2; padding: 10px 8px; text-align: left; font-size: 14px; }
    th { background: #F8F3E7; color: #0B3825; }
    .totals { margin-top: 20px; width: 320px; margin-left: auto; }
    .totals td { border: none; padding: 4px 8px; }
    .actions { margin-bottom: 20px; text-align: right; }
    .print-btn { background: #0B3825; color: #F8F3E7; border: none; border-radius: 8px; padding: 8px 16px; font-weight: 600; cursor: pointer; }
    @media print { .actions { display: none; } body { margin: 16px; } }
  </style>
</head>
<body>
  <div class="actions"><button class="print-btn" onclick="window.print()">Print / Save PDF</button></div>
  <div class="header">
    <div>
      <h1>MOKSHA HARVEST</h1>
      <p>Pure • Natural • Authentic | Made with Care for Better Living</p>
      <p><small>Address: {{WebEncode(address)}} | FSSAI: {{WebEncode(fssai)}} | GSTIN: {{WebEncode(gstin)}}</small></p>
    </div>
    <div style="text-align:right">
      <strong>TAX INVOICE</strong><br/>
      Order #: {{WebEncode(detail.OrderNumber)}}<br/>
      Date: {{detail.CreatedAtUtc:dd MMM yyyy}}<br/>
      Payment: {{WebEncode(detail.PaymentMethod)}} ({{WebEncode(detail.PaymentStatus)}})
    </div>
  </div>
  <div style="display:flex; gap: 40px; margin-top: 20px;">
    <div>
      <strong>Shipping Address</strong><br/>
      {{WebEncode(detail.ShippingAddress.FullName)}}<br/>
      {{WebEncode(detail.ShippingAddress.AddressLine1)}} {{WebEncode(addr2)}}<br/>
      {{WebEncode(detail.ShippingAddress.City)}}, {{WebEncode(detail.ShippingAddress.State)}} - {{WebEncode(detail.ShippingAddress.PinCode)}}<br/>
      Phone: {{WebEncode(detail.ShippingAddress.MobileNumber)}}
    </div>
  </div>
  <table>
    <thead><tr><th>Item</th><th style="text-align:center">Qty</th><th style="text-align:right">Rate</th><th style="text-align:right">GST (Incl.)</th><th style="text-align:right">Amount</th></tr></thead>
    <tbody>{{rows}}</tbody>
  </table>
  <table class="totals">
    <tr><td>Subtotal</td><td style="text-align:right">₹{{detail.SubtotalAmount:F2}}</td></tr>
    <tr><td>Discount</td><td style="text-align:right">-₹{{detail.DiscountAmount:F2}}</td></tr>
    <tr><td>Shipping</td><td style="text-align:right">₹{{detail.ShippingAmount:F2}}</td></tr>
    <tr><td>Included GST</td><td style="text-align:right">₹{{detail.TaxAmount:F2}}</td></tr>
    <tr><td><strong>Total Paid / Payable</strong></td><td style="text-align:right"><strong>₹{{detail.TotalAmount:F2}}</strong></td></tr>
  </table>
</body>
</html>
""";
    }

    public async Task<int> ReleaseExpiredReservationsAsync(CancellationToken ct = default)
    {
        var now = DateTime.UtcNow;
        var expiredOrders = await _db.Orders
            .Include(o => o.Items)
            .Include(o => o.StatusHistory)
            .Where(o => o.OrderStatus == OrderStatus.PendingPayment &&
                        o.PaymentStatus == PaymentStatus.Pending &&
                        o.ReservationExpiresAtUtc != null &&
                        o.ReservationExpiresAtUtc < now &&
                        !o.InventoryReleased)
            .ToListAsync(ct);

        foreach (var order in expiredOrders)
        {
            order.OrderStatus = OrderStatus.Cancelled;
            order.CancellationReason = "Payment window expired; inventory reservation released.";
            order.StatusHistory.Add(new OrderStatusHistory
            {
                OrderId = order.Id,
                FromStatus = OrderStatus.PendingPayment,
                ToStatus = OrderStatus.Cancelled,
                Notes = order.CancellationReason,
                ChangedByName = "ReservationCleanup"
            });
            await ReleaseOrderReservedStockAsync(order, "Reservation expired", ct);
        }

        if (expiredOrders.Count > 0)
        {
            await _db.SaveChangesAsync(ct);
            if (_cacheInvalidator is not null)
                await _cacheInvalidator.InvalidateAllAsync(ct);
        }

        return expiredOrders.Count;
    }

    private async Task FinalizeOrderAfterPaymentAsync(Order order, string note, CancellationToken ct)
    {
        if (order.InventoryFinalized) return; // Idempotency guard

        order.PaymentStatus = PaymentStatus.Paid;
        order.OrderStatus = OrderStatus.Confirmed;
        order.ConfirmedAtUtc = DateTime.UtcNow;
        order.InventoryFinalized = true;

        foreach (var item in order.Items)
        {
            var inv = await _db.Inventories.FirstOrDefaultAsync(x => x.ProductVariantId == item.ProductVariantId, ct);
            if (inv is not null)
            {
                inv.ReservedStock = Math.Max(0, inv.ReservedStock - item.Quantity);
                _db.InventoryTransactions.Add(new InventoryTransaction
                {
                    InventoryId = inv.Id,
                    TransactionType = InventoryTransactionType.Sold,
                    QuantityDelta = 0,
                    AvailableAfter = inv.AvailableStock,
                    ReservedAfter = inv.ReservedStock,
                    ReferenceType = "Order",
                    ReferenceId = order.OrderNumber,
                    Notes = "Payment captured; reservation finalized as sold"
                });
            }

            var product = await _db.Products.FirstOrDefaultAsync(p => p.Id == item.ProductId, ct);
            if (product is not null)
                product.TotalSoldCount += item.Quantity;
        }

        order.StatusHistory.Add(new OrderStatusHistory
        {
            OrderId = order.Id,
            FromStatus = OrderStatus.PendingPayment,
            ToStatus = OrderStatus.Confirmed,
            Notes = note,
            ChangedByName = "Razorpay"
        });
    }

    private async Task ReleaseOrderReservedStockAsync(Order order, string reason, CancellationToken ct)
    {
        if (order.InventoryReleased) return;
        order.InventoryReleased = true;

        foreach (var item in order.Items)
        {
            var inv = await _db.Inventories.FirstOrDefaultAsync(x => x.ProductVariantId == item.ProductVariantId, ct);
            if (inv is null) continue;

            if (order.InventoryFinalized)
            {
                inv.AvailableStock += item.Quantity;
                _db.InventoryTransactions.Add(new InventoryTransaction
                {
                    InventoryId = inv.Id,
                    TransactionType = InventoryTransactionType.Returned,
                    QuantityDelta = item.Quantity,
                    AvailableAfter = inv.AvailableStock,
                    ReservedAfter = inv.ReservedStock,
                    ReferenceType = "Order",
                    ReferenceId = order.OrderNumber,
                    Notes = reason
                });
            }
            else
            {
                var releaseQty = Math.Min(inv.ReservedStock, item.Quantity);
                inv.ReservedStock -= releaseQty;
                inv.AvailableStock += item.Quantity;
                _db.InventoryTransactions.Add(new InventoryTransaction
                {
                    InventoryId = inv.Id,
                    TransactionType = InventoryTransactionType.ReservationReleased,
                    QuantityDelta = item.Quantity,
                    AvailableAfter = inv.AvailableStock,
                    ReservedAfter = inv.ReservedStock,
                    ReferenceType = "Order",
                    ReferenceId = order.OrderNumber,
                    Notes = reason
                });
            }
        }
    }

    private async Task DispatchOrderConfirmationAsync(Order order, bool optInWhatsApp, CancellationToken ct)
    {
        if (optInWhatsApp && !string.IsNullOrWhiteSpace(order.GuestPhone))
        {
            await _whatsAppService.SendTemplateNotificationAsync(
                order.Id,
                order.GuestPhone,
                "order_confirmed",
                new Dictionary<string, string>
                {
                    ["orderNumber"] = order.OrderNumber,
                    ["totalAmount"] = $"₹{order.TotalAmount:F2}"
                },
                ct);
        }

        if (!string.IsNullOrWhiteSpace(order.GuestEmail))
        {
            await _emailService.SendEmailAsync(
                order.GuestEmail,
                $"Order Confirmed - {order.OrderNumber} | Moksha Harvest",
                $"<h2>Thank you for your order!</h2><p>Your Moksha Harvest order <strong>{order.OrderNumber}</strong> totaling <strong>₹{order.TotalAmount:F2}</strong> has been confirmed.</p>",
                order.Id,
                order.UserId,
                ct);
        }
    }

    private async Task<Cart?> LoadCartWithItemsAsync(Guid? userId, string? guestToken, CancellationToken ct)
    {
        IQueryable<Cart> query = _db.Carts
            .Include(c => c.Items)
                .ThenInclude(i => i.ProductVariant)
                    .ThenInclude(v => v.Product)
            .Include(c => c.Items)
                .ThenInclude(i => i.ProductVariant)
                    .ThenInclude(v => v.Inventory);

        if (userId.HasValue)
            return await query.FirstOrDefaultAsync(c => c.UserId == userId.Value && !c.IsDeleted, ct);
        if (!string.IsNullOrWhiteSpace(guestToken))
            return await query.FirstOrDefaultAsync(c => c.GuestToken == guestToken && !c.IsDeleted, ct);
        return null;
    }

    private static ShippingZone? MatchShippingZone(IReadOnlyList<ShippingZone> zones, string pin, string? state)
    {
        var byPin = zones.FirstOrDefault(z =>
            !string.IsNullOrWhiteSpace(z.PinCodePrefixes) &&
            z.PinCodePrefixes.Split(',', StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries)
                .Any(prefix => pin.StartsWith(prefix, StringComparison.OrdinalIgnoreCase)));

        if (byPin is not null) return byPin;

        if (!string.IsNullOrWhiteSpace(state))
        {
            var byState = zones.FirstOrDefault(z =>
                z.StatesCommaSeparated.Split(',', StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries)
                    .Any(s => string.Equals(s, state.Trim(), StringComparison.OrdinalIgnoreCase)));
            if (byState is not null) return byState;
        }

        return zones.FirstOrDefault(z =>
            z.StatesCommaSeparated.Contains("All India", StringComparison.OrdinalIgnoreCase)) ?? zones.FirstOrDefault();
    }

    private static OrderDetailDto MapOrderDetail(Order order)
    {
        var shipAddr = JsonSerializer.Deserialize<UpsertAddressDto>(order.ShippingAddressJson, JsonOpts)
            ?? new UpsertAddressDto("", order.GuestPhone, order.GuestEmail, "", null, null, "", "", "", "", "India", "Home", true, true);
        var billAddr = JsonSerializer.Deserialize<UpsertAddressDto>(order.BillingAddressJson, JsonOpts) ?? shipAddr;

        return new OrderDetailDto(
            order.Id,
            order.OrderNumber,
            order.OrderStatus.ToString(),
            order.PaymentStatus.ToString(),
            order.PaymentMethod.ToString(),
            order.Currency,
            order.SubtotalAmount,
            order.DiscountAmount,
            order.TaxAmount,
            order.ShippingAmount,
            order.TotalAmount,
            order.CouponCode,
            ToAddressDto(shipAddr),
            ToAddressDto(billAddr),
            order.CustomerNotes,
            order.CancellationReason,
            order.CreatedAtUtc,
            order.ConfirmedAtUtc,
            order.DeliveredAtUtc,
            order.Items.Select(i => new OrderItemDto(
                i.Id, i.ProductId, i.ProductVariantId, i.ProductNameSnapshot, i.VariantLabelSnapshot,
                i.SkuSnapshot, i.PackagingTypeSnapshot, i.Quantity, i.UnitMrpSnapshot, i.UnitPriceSnapshot,
                i.TaxRatePercentSnapshot, i.TaxAmountSnapshot, i.LineTotalAmount
            )).ToList(),
            order.StatusHistory.Select(h => new OrderStatusHistoryDto(
                h.FromStatus.ToString(), h.ToStatus.ToString(), h.Notes, h.ChangedByName, h.CreatedAtUtc
            )).ToList(),
            order.Shipment is null ? null : new ShipmentDto(
                order.Shipment.CourierName, order.Shipment.TrackingNumber, order.Shipment.TrackingUrl,
                order.Shipment.ShippedAtUtc, order.Shipment.EstimatedDeliveryAtUtc, order.Shipment.DeliveredAtUtc
            )
        );
    }

    private static AddressDto ToAddressDto(UpsertAddressDto a) => new(
        Guid.Empty, a.FullName, a.MobileNumber, a.Email, a.AddressLine1, a.AddressLine2, a.Landmark,
        a.City, a.District, a.State, a.PinCode, a.Country, a.AddressType, a.IsDefaultShipping, a.IsDefaultBilling
    );

    private static string GenerateOrderNumber()
    {
        var date = DateTime.UtcNow.ToString("yyyyMMdd");
        var suffix = RandomNumberGenerator.GetInt32(100000, 999999);
        return $"MH-{date}-{suffix}";
    }

    private static string WebEncode(string input) => System.Net.WebUtility.HtmlEncode(input);
}
