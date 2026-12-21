using MokshaHarvest.Domain.Common;
using MokshaHarvest.Domain.Enums;

namespace MokshaHarvest.Domain.Entities;

public class Coupon : BaseEntity
{
    public string Code { get; set; } = string.Empty;
    public string Description { get; set; } = string.Empty;
    public DiscountType DiscountType { get; set; } = DiscountType.Percentage;
    public decimal DiscountValue { get; set; }
    public decimal MinimumOrderAmount { get; set; }
    public decimal? MaxDiscountAmount { get; set; }
    public int? UsageLimitTotal { get; set; }
    public int? UsageLimitPerUser { get; set; }
    public int TimesUsed { get; set; }
    public DateTime StartsAtUtc { get; set; } = DateTime.UtcNow;
    public DateTime EndsAtUtc { get; set; } = DateTime.UtcNow.AddMonths(3);
    public Guid? ApplicableCategoryId { get; set; }
    public Guid? ApplicableProductId { get; set; }
    public bool IsActive { get; set; } = true;

    public ICollection<CouponUsage> Usages { get; set; } = new List<CouponUsage>();
}

public class CouponUsage : BaseEntity
{
    public Guid CouponId { get; set; }
    public Coupon Coupon { get; set; } = null!;

    public Guid OrderId { get; set; }
    public Guid? UserId { get; set; }
    public string CustomerEmail { get; set; } = string.Empty;
    public decimal DiscountApplied { get; set; }
}

public class Review : BaseEntity
{
    public Guid ProductId { get; set; }
    public Product Product { get; set; } = null!;

    public Guid? UserId { get; set; }
    public Guid? OrderId { get; set; }
    public string ReviewerName { get; set; } = string.Empty;
    public int Rating { get; set; }
    public string Title { get; set; } = string.Empty;
    public string Comment { get; set; } = string.Empty;
    public bool IsVerifiedPurchase { get; set; }
    public bool IsApproved { get; set; }
    public string? AdminReply { get; set; }
}

public class BulkOrderEnquiry : BaseEntity
{
    public string FullName { get; set; } = string.Empty;
    public string? BusinessName { get; set; }
    public string MobileNumber { get; set; } = string.Empty;
    public string Email { get; set; } = string.Empty;
    public string CityState { get; set; } = string.Empty;
    public string ProductsRequired { get; set; } = string.Empty;
    public string EstimatedQuantity { get; set; } = string.Empty;
    public string? Message { get; set; }
    public EnquiryStatus Status { get; set; } = EnquiryStatus.New;
    public string? AdminNotes { get; set; }
    public decimal? QuotedAmount { get; set; }
}

public class ContactEnquiry : BaseEntity
{
    public string FullName { get; set; } = string.Empty;
    public string Email { get; set; } = string.Empty;
    public string? Phone { get; set; }
    public string Subject { get; set; } = string.Empty;
    public string Message { get; set; } = string.Empty;
    public EnquiryStatus Status { get; set; } = EnquiryStatus.New;
    public string? AdminNotes { get; set; }
}

public class NewsletterSubscriber : BaseEntity
{
    public string Email { get; set; } = string.Empty;
    public string? Name { get; set; }
    public bool MarketingConsentGiven { get; set; }
    public DateTime ConsentTimestampUtc { get; set; } = DateTime.UtcNow;
    public string ConsentSource { get; set; } = "WebsiteFooter";
    public bool IsSubscribed { get; set; } = true;
    public DateTime? UnsubscribedAtUtc { get; set; }
}

public class Banner : BaseEntity
{
    public string Title { get; set; } = string.Empty;
    public string Subtitle { get; set; } = string.Empty;
    public string ImageUrl { get; set; } = string.Empty;
    public string? MobileImageUrl { get; set; }
    public string CtaText { get; set; } = string.Empty;
    public string CtaLink { get; set; } = string.Empty;
    public string Placement { get; set; } = "Hero";
    public int DisplayOrder { get; set; }
    public bool IsActive { get; set; } = true;
}

public class Notification : BaseEntity
{
    public Guid? UserId { get; set; }
    public Guid? OrderId { get; set; }
    public NotificationChannel Channel { get; set; }
    public string TemplateKey { get; set; } = string.Empty;
    public string Recipient { get; set; } = string.Empty;
    public string Subject { get; set; } = string.Empty;
    public string MessageBody { get; set; } = string.Empty;
    public NotificationStatus Status { get; set; } = NotificationStatus.Pending;
    public int RetryCount { get; set; }
    public string? ErrorMessage { get; set; }
    public DateTime? SentAtUtc { get; set; }
}

public class WhatsAppMessage : BaseEntity
{
    public Guid? OrderId { get; set; }
    public string PhoneNumber { get; set; } = string.Empty;
    public string TemplateName { get; set; } = string.Empty;
    public string Direction { get; set; } = "Outbound";
    public string? ProviderMessageId { get; set; }
    public string DeliveryStatus { get; set; } = "Queued";
    public string? PayloadJson { get; set; }
    public string? ErrorMessage { get; set; }
}

public class StoreSetting : BaseEntity
{
    public string Key { get; set; } = string.Empty;
    public string Group { get; set; } = "General";
    public string Value { get; set; } = string.Empty;
    public string? Description { get; set; }
    public bool IsPublic { get; set; }
    public bool IsSensitive { get; set; }
}

public class AuditLog : BaseEntity
{
    public Guid? UserId { get; set; }
    public string? UserEmail { get; set; }
    public string Action { get; set; } = string.Empty;
    public string EntityName { get; set; } = string.Empty;
    public string EntityId { get; set; } = string.Empty;
    public string? OldValuesJson { get; set; }
    public string? NewValuesJson { get; set; }
    public string? IpAddress { get; set; }
}
