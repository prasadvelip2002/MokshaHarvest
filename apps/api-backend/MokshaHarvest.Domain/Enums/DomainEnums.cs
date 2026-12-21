namespace MokshaHarvest.Domain.Enums;

public enum OrderStatus
{
    PendingPayment = 0,
    Confirmed = 1,
    Processing = 2,
    Packed = 3,
    Shipped = 4,
    OutForDelivery = 5,
    Delivered = 6,
    Cancelled = 7,
    ReturnRequested = 8,
    Returned = 9
}

public enum PaymentStatus
{
    Pending = 0,
    Paid = 1,
    Failed = 2,
    PartiallyRefunded = 3,
    Refunded = 4
}

public enum PaymentMethod
{
    Razorpay = 0,
    CashOnDelivery = 1
}

public enum DiscountType
{
    Percentage = 0,
    FixedAmount = 1
}

public enum PackagingType
{
    StandUpPouch = 0,
    GlassJar = 1,
    FoodGradeContainer = 2,
    GiftBox = 3
}

public enum WeightUnit
{
    G = 0,
    Kg = 1,
    Ml = 2,
    L = 3
}

public enum AddressType
{
    Home = 0,
    Work = 1,
    Other = 2
}

public enum InventoryTransactionType
{
    StockReceived = 0,
    Reserved = 1,
    ReservationReleased = 2,
    Sold = 3,
    Adjustment = 4,
    Damaged = 5,
    Expired = 6,
    Returned = 7
}

public enum EnquiryStatus
{
    New = 0,
    InReview = 1,
    Quoted = 2,
    Converted = 3,
    Closed = 4
}

public enum ReturnStatus
{
    Requested = 0,
    Approved = 1,
    Rejected = 2,
    PickedUp = 3,
    Refunded = 4
}

public enum NotificationChannel
{
    WhatsApp = 0,
    Email = 1,
    InApp = 2
}

public enum NotificationStatus
{
    Pending = 0,
    Sent = 1,
    Delivered = 2,
    Read = 3,
    Failed = 4
}

public enum ProductImageType
{
    FrontPackaging = 0,
    AngledPackaging = 1,
    Ingredients = 2,
    Lifestyle = 3,
    PromotionalPoster = 4
}
