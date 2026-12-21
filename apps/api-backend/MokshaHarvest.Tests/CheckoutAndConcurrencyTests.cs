using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Diagnostics;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.Hosting;
using Microsoft.Extensions.Logging.Abstractions;
using Moq;
using MokshaHarvest.Application.DTOs;
using MokshaHarvest.Application.Interfaces;
using MokshaHarvest.Application.Services;
using MokshaHarvest.Domain.Entities;
using MokshaHarvest.Domain.Enums;
using MokshaHarvest.Domain.Exceptions;
using MokshaHarvest.Infrastructure.Persistence;
using MokshaHarvest.Infrastructure.Services;

namespace MokshaHarvest.Tests;

public class CheckoutAndConcurrencyTests
{
    private static AppDbContext CreateInMemoryDb()
    {
        var options = new DbContextOptionsBuilder<AppDbContext>()
            .UseInMemoryDatabase($"mh_test_{Guid.NewGuid():N}")
            .ConfigureWarnings(w => w.Ignore(InMemoryEventId.TransactionIgnoredWarning))
            .Options;
        return new AppDbContext(options);
    }

    private static (AppDbContext Db, ProductVariant Variant) SeedSingleProduct(int stock = 5)
    {
        var db = CreateInMemoryDb();
        var cat = new Category { Name = "Homemade Pickles", Slug = "pickles", DisplayOrder = 1 };
        var product = new Product
        {
            Category = cat,
            Name = "Mango Pickle",
            Slug = "mango-pickle",
            ShortDescription = "Raw mango pickle",
            Description = "Traditional mango pickle",
            IsActive = true
        };
        var variant = new ProductVariant
        {
            Product = product,
            Sku = "MH-TEST-01",
            Weight = 250,
            WeightUnit = WeightUnit.G,
            VariantLabel = "250g",
            Mrp = 320m,
            SellingPrice = 299m,
            TaxRatePercent = 5m,
            IsActive = true,
            Inventory = new Inventory { AvailableStock = stock, ReservedStock = 0 }
        };
        db.Categories.Add(cat);
        db.Products.Add(product);
        db.ProductVariants.Add(variant);
        db.ShippingZones.Add(new ShippingZone
        {
            Name = "All India",
            StatesCommaSeparated = "All India",
            IsServiceable = true,
            IsCodAvailable = true,
            EstimatedDaysMin = 3,
            EstimatedDaysMax = 6,
            Rates = new List<ShippingRate>
            {
                new() { Name = "Standard", BaseCharge = 49m, FreeShippingThreshold = 799m, PerKgExtraCharge = 20m, IsActive = true }
            }
        });
        db.SaveChanges();
        return (db, variant);
    }

    private static CheckoutAndOrderService BuildCheckoutService(AppDbContext db)
    {
        var config = new ConfigurationBuilder()
            .AddInMemoryCollection(new Dictionary<string, string?>
            {
                ["Razorpay:KeyId"] = "",
                ["Razorpay:KeySecret"] = "",
                ["Razorpay:WebhookSecret"] = ""
            }).Build();
        var env = new Mock<IHostEnvironment>();
        env.Setup(e => e.EnvironmentName).Returns("Development");

        var gw = new RazorpayPaymentGatewayService(new HttpClient(), config, env.Object, NullLogger<RazorpayPaymentGatewayService>.Instance);
        var wa = new WhatsAppCloudService(new HttpClient(), db, config, NullLogger<WhatsAppCloudService>.Instance);
        var email = new SmtpEmailService(config, db, NullLogger<SmtpEmailService>.Instance);
        return new CheckoutAndOrderService(db, gw, wa, email);
    }

    [Fact]
    public async Task PlaceOrder_And_VerifyPayment_ReservesAndFinalizesStockOnce()
    {
        var (db, variant) = SeedSingleProduct(stock: 5);
        var cartSvc = new CartService(db);
        var checkoutSvc = BuildCheckoutService(db);

        await cartSvc.AddItemAsync(null, new AddToCartRequestDto(variant.Id, 2, "guest-abc"));

        var addr = new UpsertAddressDto("Ravi Kumar", "9876543210", "ravi@example.com", "12 MG Road", null, null, "Bengaluru", "Bengaluru Urban", "Karnataka", "560001", "India", "Home", true, true);
        var placed = await checkoutSvc.PlaceOrderAsync(null, new PlaceOrderRequestDto(addr, null, true, "Razorpay", null, null, true, "guest-abc"));

        Assert.Equal("PendingPayment", placed.OrderStatus);
        Assert.NotNull(placed.RazorpayOrderId);

        var invAfterPlace = await db.Inventories.FirstAsync(i => i.ProductVariantId == variant.Id);
        Assert.Equal(3, invAfterPlace.AvailableStock);
        Assert.Equal(2, invAfterPlace.ReservedStock);

        // Verify payment signature using dev test secret
        var paymentId = "pay_dev_123456";
        var sig = RazorpayPaymentGatewayService.ComputeHmacSha256($"{placed.RazorpayOrderId}|{paymentId}", "dev_razorpay_secret");

        var confirmed = await checkoutSvc.VerifyPaymentAsync(new VerifyPaymentRequestDto(placed.OrderId, placed.RazorpayOrderId!, paymentId, sig));
        Assert.Equal("Confirmed", confirmed.OrderStatus);
        Assert.Equal("Paid", confirmed.PaymentStatus);

        var invAfterVerify = await db.Inventories.FirstAsync(i => i.ProductVariantId == variant.Id);
        Assert.Equal(3, invAfterVerify.AvailableStock);
        Assert.Equal(0, invAfterVerify.ReservedStock);

        // Duplicate webhook delivery must be idempotent and not deduct stock twice
        var webhookPayload = $"{{\"id\":\"evt_dup_1\",\"event\":\"payment.captured\",\"payload\":{{\"payment\":{{\"entity\":{{\"id\":\"{paymentId}\",\"order_id\":\"{placed.RazorpayOrderId}\",\"method\":\"upi\"}}}}}}}}";
        var webhookSig = RazorpayPaymentGatewayService.ComputeHmacSha256(webhookPayload, "dev_webhook_secret");
        await checkoutSvc.ProcessRazorpayWebhookAsync(webhookPayload, webhookSig);
        await checkoutSvc.ProcessRazorpayWebhookAsync(webhookPayload, webhookSig);

        var invAfterWebhook = await db.Inventories.FirstAsync(i => i.ProductVariantId == variant.Id);
        Assert.Equal(3, invAfterWebhook.AvailableStock);
        Assert.Equal(0, invAfterWebhook.ReservedStock);
    }

    [Fact]
    public async Task PlaceOrder_WhenStockExhausted_ThrowsConflict()
    {
        var (db, variant) = SeedSingleProduct(stock: 2);
        var cartSvc = new CartService(db);
        var checkoutSvc = BuildCheckoutService(db);

        await cartSvc.AddItemAsync(null, new AddToCartRequestDto(variant.Id, 2, "guest-1"));

        // Simulate another customer buying the 2 units before checkout
        var inv = await db.Inventories.FirstAsync(i => i.ProductVariantId == variant.Id);
        inv.AvailableStock = 0;
        await db.SaveChangesAsync();

        var addr = new UpsertAddressDto("Priya", "9876543211", "priya@example.com", "45 Indiranagar", null, null, "Bengaluru", "Bengaluru Urban", "Karnataka", "560038", "India", "Home", true, true);
        await Assert.ThrowsAsync<ConflictException>(() =>
            checkoutSvc.PlaceOrderAsync(null, new PlaceOrderRequestDto(addr, null, true, "CashOnDelivery", null, null, false, "guest-1")));
    }

    [Fact]
    public async Task CancelOrder_RestoresAvailableStock()
    {
        var (db, variant) = SeedSingleProduct(stock: 10);
        var cartSvc = new CartService(db);
        var checkoutSvc = BuildCheckoutService(db);
        var userId = Guid.NewGuid();

        await cartSvc.AddItemAsync(userId, new AddToCartRequestDto(variant.Id, 3));
        var addr = new UpsertAddressDto("Karthik", "9876543212", "karthik@example.com", "10 Jayanagar", null, null, "Bengaluru", "Bengaluru Urban", "Karnataka", "560011", "India", "Home", true, true);
        var placed = await checkoutSvc.PlaceOrderAsync(userId, new PlaceOrderRequestDto(addr, null, true, "CashOnDelivery"));

        Assert.Equal(7, (await db.Inventories.FirstAsync()).AvailableStock);

        var cancelled = await checkoutSvc.CancelOrderAsync(placed.OrderId, userId, false, new CancelOrderRequestDto("Changed mind"));
        Assert.Equal("Cancelled", cancelled.OrderStatus);
        Assert.Equal(10, (await db.Inventories.FirstAsync()).AvailableStock);
    }
}
