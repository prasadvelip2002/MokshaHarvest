using MokshaHarvest.Domain.Entities;
using MokshaHarvest.Domain.Enums;

namespace MokshaHarvest.Application.Services;

public static class PricingAndTaxHelper
{
    public static decimal CalculateDiscount(Coupon? coupon, decimal subtotal, IReadOnlyList<CartItem> items)
    {
        if (coupon is null || !coupon.IsActive) return 0m;
        var now = DateTime.UtcNow;
        if (now < coupon.StartsAtUtc || now > coupon.EndsAtUtc) return 0m;
        if (coupon.UsageLimitTotal.HasValue && coupon.TimesUsed >= coupon.UsageLimitTotal.Value) return 0m;
        if (subtotal < coupon.MinimumOrderAmount) return 0m;

        decimal eligibleSubtotal = subtotal;
        if (coupon.ApplicableCategoryId.HasValue || coupon.ApplicableProductId.HasValue)
        {
            eligibleSubtotal = items
                .Where(i =>
                    (!coupon.ApplicableCategoryId.HasValue || i.ProductVariant.Product.CategoryId == coupon.ApplicableCategoryId.Value) &&
                    (!coupon.ApplicableProductId.HasValue || i.ProductVariant.ProductId == coupon.ApplicableProductId.Value))
                .Sum(i => i.ProductVariant.SellingPrice * i.Quantity);
        }

        if (eligibleSubtotal <= 0) return 0m;

        decimal rawDiscount = coupon.DiscountType == DiscountType.Percentage
            ? Math.Round(eligibleSubtotal * (coupon.DiscountValue / 100m), 2, MidpointRounding.AwayFromZero)
            : coupon.DiscountValue;

        if (coupon.MaxDiscountAmount.HasValue)
            rawDiscount = Math.Min(rawDiscount, coupon.MaxDiscountAmount.Value);

        return Math.Min(rawDiscount, eligibleSubtotal);
    }

    public static decimal CalculateInclusiveTax(decimal lineTotalAfterDiscount, decimal taxRatePercent)
    {
        if (taxRatePercent <= 0 || lineTotalAfterDiscount <= 0) return 0m;
        // Indian GST-inclusive pricing breakdown: Tax = Price * Rate / (100 + Rate)
        return Math.Round(lineTotalAfterDiscount * taxRatePercent / (100m + taxRatePercent), 2, MidpointRounding.AwayFromZero);
    }

    public static decimal CalculateVariantWeightInKg(ProductVariant variant)
    {
        return variant.WeightUnit switch
        {
            WeightUnit.G => variant.Weight / 1000m,
            WeightUnit.Kg => variant.Weight,
            WeightUnit.Ml => variant.Weight / 1000m,
            WeightUnit.L => variant.Weight,
            _ => 0.25m
        };
    }
}
