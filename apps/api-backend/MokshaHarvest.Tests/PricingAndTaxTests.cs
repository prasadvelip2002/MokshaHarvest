using MokshaHarvest.Application.Services;
using MokshaHarvest.Domain.Entities;
using MokshaHarvest.Domain.Enums;

namespace MokshaHarvest.Tests;

public class PricingAndTaxTests
{
    [Fact]
    public void CalculateDiscount_PercentageWithCap_RespectsMaximumCap()
    {
        var coupon = new Coupon
        {
            Code = "SAVE20",
            DiscountType = DiscountType.Percentage,
            DiscountValue = 20m,
            MinimumOrderAmount = 500m,
            MaxDiscountAmount = 120m,
            StartsAtUtc = DateTime.UtcNow.AddDays(-1),
            EndsAtUtc = DateTime.UtcNow.AddDays(5),
            IsActive = true
        };

        var discount = PricingAndTaxHelper.CalculateDiscount(coupon, 1000m, Array.Empty<CartItem>());
        Assert.Equal(120m, discount);
    }

    [Fact]
    public void CalculateDiscount_BelowMinimumOrder_ReturnsZero()
    {
        var coupon = new Coupon
        {
            Code = "MIN500",
            DiscountType = DiscountType.FixedAmount,
            DiscountValue = 100m,
            MinimumOrderAmount = 500m,
            StartsAtUtc = DateTime.UtcNow.AddDays(-1),
            EndsAtUtc = DateTime.UtcNow.AddDays(5),
            IsActive = true
        };

        var discount = PricingAndTaxHelper.CalculateDiscount(coupon, 450m, Array.Empty<CartItem>());
        Assert.Equal(0m, discount);
    }

    [Fact]
    public void CalculateInclusiveTax_FivePercentGst_ExtractsExpectedAmount()
    {
        // ₹210 inclusive of 5% GST => 210 * 5 / 105 = ₹10.00
        var tax = PricingAndTaxHelper.CalculateInclusiveTax(210m, 5m);
        Assert.Equal(10.00m, tax);
    }
}
