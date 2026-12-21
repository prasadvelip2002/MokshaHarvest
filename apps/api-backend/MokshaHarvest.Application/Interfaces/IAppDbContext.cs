using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Storage;
using MokshaHarvest.Domain.Entities;

namespace MokshaHarvest.Application.Interfaces;

public interface IAppDbContext
{
    DbSet<ApplicationUser> Users { get; }
    DbSet<RefreshToken> RefreshTokens { get; }
    DbSet<CustomerProfile> CustomerProfiles { get; }
    DbSet<Address> Addresses { get; }
    DbSet<Category> Categories { get; }
    DbSet<Product> Products { get; }
    DbSet<ProductVariant> ProductVariants { get; }
    DbSet<ProductImage> ProductImages { get; }
    DbSet<ProductIngredient> ProductIngredients { get; }
    DbSet<ProductNutrition> ProductNutrition { get; }
    DbSet<ProductAllergen> ProductAllergens { get; }
    DbSet<Inventory> Inventories { get; }
    DbSet<InventoryBatch> InventoryBatches { get; }
    DbSet<InventoryTransaction> InventoryTransactions { get; }
    DbSet<Cart> Carts { get; }
    DbSet<CartItem> CartItems { get; }
    DbSet<Wishlist> Wishlists { get; }
    DbSet<WishlistItem> WishlistItems { get; }
    DbSet<Order> Orders { get; }
    DbSet<OrderItem> OrderItems { get; }
    DbSet<OrderStatusHistory> OrderStatusHistories { get; }
    DbSet<Payment> Payments { get; }
    DbSet<PaymentTransaction> PaymentTransactions { get; }
    DbSet<PaymentWebhook> PaymentWebhooks { get; }
    DbSet<Refund> Refunds { get; }
    DbSet<ReturnRequest> ReturnRequests { get; }
    DbSet<Shipment> Shipments { get; }
    DbSet<ShippingZone> ShippingZones { get; }
    DbSet<ShippingRate> ShippingRates { get; }
    DbSet<Coupon> Coupons { get; }
    DbSet<CouponUsage> CouponUsages { get; }
    DbSet<Review> Reviews { get; }
    DbSet<BulkOrderEnquiry> BulkOrderEnquiries { get; }
    DbSet<ContactEnquiry> ContactEnquiries { get; }
    DbSet<NewsletterSubscriber> NewsletterSubscribers { get; }
    DbSet<Banner> Banners { get; }
    DbSet<Notification> Notifications { get; }
    DbSet<WhatsAppMessage> WhatsAppMessages { get; }
    DbSet<StoreSetting> StoreSettings { get; }
    DbSet<AuditLog> AuditLogs { get; }

    Task<int> SaveChangesAsync(CancellationToken cancellationToken = default);
    Task<IDbContextTransaction> BeginTransactionAsync(CancellationToken cancellationToken = default);
    Task<T> ExecuteInTransactionAsync<T>(Func<Task<T>> operation, CancellationToken cancellationToken = default);
}
