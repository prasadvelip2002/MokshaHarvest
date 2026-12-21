using System.Text.RegularExpressions;
using FluentValidation;
using MokshaHarvest.Application.DTOs;

namespace MokshaHarvest.Application.Validators;

public static class IndianValidationRules
{
    public static readonly Regex PinCodeRegex = new(@"^[1-9][0-9]{5}$", RegexOptions.Compiled);
    public static readonly Regex IndianMobileRegex = new(@"^(\+91[\-\s]?)?[6-9]\d{9}$", RegexOptions.Compiled);
}

public class RegisterRequestValidator : AbstractValidator<RegisterRequestDto>
{
    public RegisterRequestValidator()
    {
        RuleFor(x => x.FullName).NotEmpty().MinimumLength(2).MaximumLength(120);
        RuleFor(x => x.Email).NotEmpty().EmailAddress().MaximumLength(160);
        RuleFor(x => x.PhoneNumber)
            .Matches(IndianValidationRules.IndianMobileRegex)
            .When(x => !string.IsNullOrWhiteSpace(x.PhoneNumber))
            .WithMessage("Enter a valid 10-digit Indian mobile number.");
        RuleFor(x => x.Password)
            .NotEmpty()
            .MinimumLength(8)
            .Matches("[A-Z]").WithMessage("Password must contain an uppercase letter.")
            .Matches("[a-z]").WithMessage("Password must contain a lowercase letter.")
            .Matches("[0-9]").WithMessage("Password must contain a digit.");
    }
}

public class UpsertAddressValidator : AbstractValidator<UpsertAddressDto>
{
    public UpsertAddressValidator()
    {
        RuleFor(x => x.FullName).NotEmpty().MinimumLength(2).MaximumLength(120);
        RuleFor(x => x.MobileNumber).NotEmpty().Matches(IndianValidationRules.IndianMobileRegex)
            .WithMessage("Enter a valid 10-digit Indian mobile number.");
        RuleFor(x => x.Email).NotEmpty().EmailAddress().MaximumLength(160);
        RuleFor(x => x.AddressLine1).NotEmpty().MinimumLength(5).MaximumLength(250);
        RuleFor(x => x.City).NotEmpty().MaximumLength(100);
        RuleFor(x => x.District).NotEmpty().MaximumLength(100);
        RuleFor(x => x.State).NotEmpty().MaximumLength(100);
        RuleFor(x => x.PinCode).NotEmpty().Matches(IndianValidationRules.PinCodeRegex)
            .WithMessage("Enter a valid 6-digit Indian PIN code.");
        RuleFor(x => x.Country).NotEmpty().MaximumLength(60);
    }
}

public class PlaceOrderValidator : AbstractValidator<PlaceOrderRequestDto>
{
    public PlaceOrderValidator()
    {
        RuleFor(x => x.ShippingAddress).NotNull().SetValidator(new UpsertAddressValidator());
        RuleFor(x => x.BillingAddress!).SetValidator(new UpsertAddressValidator())
            .When(x => !x.SameAsShipping && x.BillingAddress is not null);
        RuleFor(x => x.PaymentMethod).NotEmpty().Must(m => m is "Razorpay" or "CashOnDelivery")
            .WithMessage("Payment method must be Razorpay or CashOnDelivery.");
    }
}

public class BulkOrderEnquiryValidator : AbstractValidator<BulkOrderEnquiryRequestDto>
{
    public BulkOrderEnquiryValidator()
    {
        RuleFor(x => x.FullName).NotEmpty().MaximumLength(120);
        RuleFor(x => x.MobileNumber).NotEmpty().Matches(IndianValidationRules.IndianMobileRegex)
            .WithMessage("Enter a valid Indian mobile number.");
        RuleFor(x => x.Email).NotEmpty().EmailAddress().MaximumLength(160);
        RuleFor(x => x.CityState).NotEmpty().MaximumLength(150);
        RuleFor(x => x.ProductsRequired).NotEmpty().MaximumLength(500);
        RuleFor(x => x.EstimatedQuantity).NotEmpty().MaximumLength(120);
    }
}

public class ContactEnquiryValidator : AbstractValidator<ContactEnquiryRequestDto>
{
    public ContactEnquiryValidator()
    {
        RuleFor(x => x.FullName).NotEmpty().MaximumLength(120);
        RuleFor(x => x.Email).NotEmpty().EmailAddress().MaximumLength(160);
        RuleFor(x => x.Subject).NotEmpty().MaximumLength(200);
        RuleFor(x => x.Message).NotEmpty().MinimumLength(10).MaximumLength(2000);
    }
}

public class NewsletterValidator : AbstractValidator<NewsletterSubscribeRequestDto>
{
    public NewsletterValidator()
    {
        RuleFor(x => x.Email).NotEmpty().EmailAddress().MaximumLength(160);
        RuleFor(x => x.MarketingConsentGiven).Equal(true)
            .WithMessage("Explicit marketing consent is required to subscribe.");
    }
}

public class CreateReviewValidator : AbstractValidator<CreateReviewRequestDto>
{
    public CreateReviewValidator()
    {
        RuleFor(x => x.ProductId).NotEmpty();
        RuleFor(x => x.ReviewerName).NotEmpty().MaximumLength(100);
        RuleFor(x => x.Rating).InclusiveBetween(1, 5);
        RuleFor(x => x.Title).NotEmpty().MaximumLength(150);
        RuleFor(x => x.Comment).NotEmpty().MinimumLength(10).MaximumLength(1500);
    }
}
