using MokshaHarvest.Domain.Common;
using MokshaHarvest.Domain.Enums;

namespace MokshaHarvest.Domain.Entities;

public class Payment : BaseEntity
{
    public Guid OrderId { get; set; }
    public Order Order { get; set; } = null!;

    public string Gateway { get; set; } = "Razorpay";
    public string GatewayOrderId { get; set; } = string.Empty;
    public string? GatewayPaymentId { get; set; }
    public string? GatewaySignature { get; set; }
    public decimal Amount { get; set; }
    public string Currency { get; set; } = "INR";
    public PaymentStatus Status { get; set; } = PaymentStatus.Pending;
    public string? MethodDetails { get; set; }
    public string? FailureReason { get; set; }
    public DateTime? PaidAtUtc { get; set; }

    public ICollection<PaymentTransaction> Transactions { get; set; } = new List<PaymentTransaction>();
}

public class PaymentTransaction : BaseEntity
{
    public Guid PaymentId { get; set; }
    public Payment Payment { get; set; } = null!;

    public string TransactionType { get; set; } = string.Empty;
    public string GatewayTransactionId { get; set; } = string.Empty;
    public decimal Amount { get; set; }
    public string Status { get; set; } = string.Empty;
    public string? RawPayloadSanitizedJson { get; set; }
}

public class PaymentWebhook : BaseEntity
{
    public string Gateway { get; set; } = "Razorpay";
    public string EventId { get; set; } = string.Empty;
    public string EventType { get; set; } = string.Empty;
    public string PayloadHash { get; set; } = string.Empty;
    public string PayloadJson { get; set; } = string.Empty;
    public bool IsSignatureValid { get; set; }
    public bool IsProcessed { get; set; }
    public DateTime? ProcessedAtUtc { get; set; }
    public string? ErrorMessage { get; set; }
}

public class Refund : BaseEntity
{
    public Guid OrderId { get; set; }
    public Order Order { get; set; } = null!;

    public Guid PaymentId { get; set; }
    public Payment Payment { get; set; } = null!;

    public string? GatewayRefundId { get; set; }
    public decimal Amount { get; set; }
    public string Reason { get; set; } = string.Empty;
    public string Status { get; set; } = "Pending";
    public Guid? ProcessedByUserId { get; set; }
    public DateTime? ProcessedAtUtc { get; set; }
}

public class ReturnRequest : BaseEntity
{
    public Guid OrderId { get; set; }
    public Order Order { get; set; } = null!;

    public Guid? UserId { get; set; }
    public string Reason { get; set; } = string.Empty;
    public string? Description { get; set; }
    public ReturnStatus Status { get; set; } = ReturnStatus.Requested;
    public string? AdminNotes { get; set; }
    public decimal RequestedRefundAmount { get; set; }
    public Guid? ReviewedByUserId { get; set; }
    public DateTime? ReviewedAtUtc { get; set; }
}

public class Shipment : BaseEntity
{
    public Guid OrderId { get; set; }
    public Order Order { get; set; } = null!;

    public string CourierName { get; set; } = string.Empty;
    public string TrackingNumber { get; set; } = string.Empty;
    public string? TrackingUrl { get; set; }
    public DateTime? ShippedAtUtc { get; set; }
    public DateTime? EstimatedDeliveryAtUtc { get; set; }
    public DateTime? DeliveredAtUtc { get; set; }
    public string ShippingProvider { get; set; } = "Manual";
    public string? ExternalShipmentId { get; set; }
    public string? Notes { get; set; }
}

public class ShippingZone : BaseEntity
{
    public string Name { get; set; } = string.Empty;
    public string StatesCommaSeparated { get; set; } = string.Empty;
    public string? PinCodePrefixes { get; set; }
    public bool IsServiceable { get; set; } = true;
    public bool IsCodAvailable { get; set; }
    public int EstimatedDaysMin { get; set; } = 3;
    public int EstimatedDaysMax { get; set; } = 7;

    public ICollection<ShippingRate> Rates { get; set; } = new List<ShippingRate>();
}

public class ShippingRate : BaseEntity
{
    public Guid ShippingZoneId { get; set; }
    public ShippingZone ShippingZone { get; set; } = null!;

    public string Name { get; set; } = "Standard Shipping";
    public decimal BaseCharge { get; set; }
    public decimal? FreeShippingThreshold { get; set; }
    public decimal PerKgExtraCharge { get; set; }
    public bool IsActive { get; set; } = true;
}
