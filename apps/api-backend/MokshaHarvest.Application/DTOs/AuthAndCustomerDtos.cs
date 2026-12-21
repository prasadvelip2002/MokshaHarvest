namespace MokshaHarvest.Application.DTOs;

public record AuthResponseDto(
    Guid UserId,
    string FullName,
    string Email,
    string? PhoneNumber,
    IReadOnlyList<string> Roles,
    string AccessToken,
    DateTime AccessTokenExpiresAtUtc
);

public record RegisterRequestDto(
    string FullName,
    string Email,
    string? PhoneNumber,
    string Password,
    bool WhatsAppOptIn = false,
    bool EmailMarketingOptIn = false,
    string? GuestToken = null
);

public record LoginRequestDto(
    string Email,
    string Password,
    string? GuestToken = null
);

public record ForgotPasswordRequestDto(string Email);

public record ResetPasswordRequestDto(string Email, string Token, string NewPassword);

public record ChangePasswordRequestDto(string CurrentPassword, string NewPassword);

public record CustomerProfileDto(
    Guid UserId,
    string FullName,
    string Email,
    string? PhoneNumber,
    DateOnly? DateOfBirth,
    string PreferredLanguage,
    bool WhatsAppOptIn,
    bool EmailMarketingOptIn
);

public record UpdateCustomerProfileDto(
    string FullName,
    string? PhoneNumber,
    DateOnly? DateOfBirth,
    string PreferredLanguage,
    bool WhatsAppOptIn,
    bool EmailMarketingOptIn
);

public record AddressDto(
    Guid Id,
    string FullName,
    string MobileNumber,
    string Email,
    string AddressLine1,
    string? AddressLine2,
    string? Landmark,
    string City,
    string District,
    string State,
    string PinCode,
    string Country,
    string AddressType,
    bool IsDefaultShipping,
    bool IsDefaultBilling
);

public record UpsertAddressDto(
    string FullName,
    string MobileNumber,
    string Email,
    string AddressLine1,
    string? AddressLine2,
    string? Landmark,
    string City,
    string District,
    string State,
    string PinCode,
    string Country,
    string AddressType,
    bool IsDefaultShipping,
    bool IsDefaultBilling
);
