using FluentValidation;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using MokshaHarvest.Application.Common;
using MokshaHarvest.Application.DTOs;
using MokshaHarvest.Application.Interfaces;
using MokshaHarvest.Domain.Entities;
using MokshaHarvest.Domain.Enums;
using MokshaHarvest.Domain.Exceptions;

namespace MokshaHarvest.Api.Controllers;

[Authorize]
[Route("api/v1/customer")]
public class CustomerController : BaseApiController
{
    private readonly IAppDbContext _db;
    private readonly UserManager<ApplicationUser> _userManager;

    public CustomerController(IAppDbContext db, UserManager<ApplicationUser> userManager)
    {
        _db = db;
        _userManager = userManager;
    }

    [HttpGet("profile")]
    public async Task<ActionResult<ApiResponse<CustomerProfileDto>>> GetProfile(CancellationToken ct)
    {
        if (!CurrentUserId.HasValue) throw new UnauthorizedDomainException("Not authenticated.");
        var user = await _db.Users.Include(u => u.CustomerProfile)
            .FirstOrDefaultAsync(u => u.Id == CurrentUserId.Value, ct)
            ?? throw new NotFoundException("Customer profile not found.");

        return Ok(ApiResponse<CustomerProfileDto>.Ok(new CustomerProfileDto(
            user.Id,
            user.FullName,
            user.Email ?? string.Empty,
            user.PhoneNumber,
            user.CustomerProfile?.DateOfBirth,
            user.CustomerProfile?.PreferredLanguage ?? "en",
            user.CustomerProfile?.WhatsAppOptIn ?? false,
            user.CustomerProfile?.EmailMarketingOptIn ?? false
        )));
    }

    [HttpPut("profile")]
    public async Task<ActionResult<ApiResponse<CustomerProfileDto>>> UpdateProfile([FromBody] UpdateCustomerProfileDto request, CancellationToken ct)
    {
        if (!CurrentUserId.HasValue) throw new UnauthorizedDomainException("Not authenticated.");
        var user = await _userManager.FindByIdAsync(CurrentUserId.Value.ToString())
            ?? throw new NotFoundException("User not found.");

        user.FullName = request.FullName.Trim();
        user.PhoneNumber = request.PhoneNumber?.Trim();
        user.UpdatedAtUtc = DateTime.UtcNow;
        await _userManager.UpdateAsync(user);

        var profile = await _db.CustomerProfiles.FirstOrDefaultAsync(p => p.UserId == user.Id, ct);
        if (profile is null)
        {
            profile = new CustomerProfile { UserId = user.Id };
            _db.CustomerProfiles.Add(profile);
        }

        profile.DateOfBirth = request.DateOfBirth;
        profile.PreferredLanguage = request.PreferredLanguage;
        profile.WhatsAppOptIn = request.WhatsAppOptIn;
        profile.EmailMarketingOptIn = request.EmailMarketingOptIn;
        profile.UpdatedAtUtc = DateTime.UtcNow;
        await _db.SaveChangesAsync(ct);

        return await GetProfile(ct);
    }

    [HttpGet("addresses")]
    public async Task<ActionResult<ApiResponse<IReadOnlyList<AddressDto>>>> GetAddresses(CancellationToken ct)
    {
        if (!CurrentUserId.HasValue) throw new UnauthorizedDomainException("Not authenticated.");
        var list = await _db.Addresses.AsNoTracking()
            .Where(a => a.UserId == CurrentUserId.Value && !a.IsDeleted)
            .OrderByDescending(a => a.IsDefaultShipping)
            .ThenByDescending(a => a.CreatedAtUtc)
            .Select(a => new AddressDto(
                a.Id, a.FullName, a.MobileNumber, a.Email, a.AddressLine1, a.AddressLine2, a.Landmark,
                a.City, a.District, a.State, a.PinCode, a.Country, a.AddressType.ToString(),
                a.IsDefaultShipping, a.IsDefaultBilling))
            .ToListAsync(ct);

        return Ok(ApiResponse<IReadOnlyList<AddressDto>>.Ok(list));
    }

    [HttpPost("addresses")]
    public async Task<ActionResult<ApiResponse<AddressDto>>> CreateAddress(
        [FromBody] UpsertAddressDto request,
        [FromServices] IValidator<UpsertAddressDto> validator,
        CancellationToken ct)
    {
        if (!CurrentUserId.HasValue) throw new UnauthorizedDomainException("Not authenticated.");
        await validator.ValidateAndThrowAsync(request, ct);

        if (request.IsDefaultShipping)
        {
            var existing = await _db.Addresses.Where(a => a.UserId == CurrentUserId.Value && a.IsDefaultShipping).ToListAsync(ct);
            foreach (var a in existing) a.IsDefaultShipping = false;
        }

        var addr = new Address
        {
            UserId = CurrentUserId.Value,
            FullName = request.FullName.Trim(),
            MobileNumber = request.MobileNumber.Trim(),
            Email = request.Email.Trim(),
            AddressLine1 = request.AddressLine1.Trim(),
            AddressLine2 = request.AddressLine2?.Trim(),
            Landmark = request.Landmark?.Trim(),
            City = request.City.Trim(),
            District = request.District.Trim(),
            State = request.State.Trim(),
            PinCode = request.PinCode.Trim(),
            Country = request.Country.Trim(),
            AddressType = Enum.TryParse<AddressType>(request.AddressType, true, out var at) ? at : AddressType.Home,
            IsDefaultShipping = request.IsDefaultShipping,
            IsDefaultBilling = request.IsDefaultBilling
        };

        _db.Addresses.Add(addr);
        await _db.SaveChangesAsync(ct);

        return Ok(ApiResponse<AddressDto>.Ok(new AddressDto(
            addr.Id, addr.FullName, addr.MobileNumber, addr.Email, addr.AddressLine1, addr.AddressLine2,
            addr.Landmark, addr.City, addr.District, addr.State, addr.PinCode, addr.Country,
            addr.AddressType.ToString(), addr.IsDefaultShipping, addr.IsDefaultBilling), "Address saved."));
    }

    [HttpDelete("addresses/{id:guid}")]
    public async Task<ActionResult<ApiResponse<string>>> DeleteAddress(Guid id, CancellationToken ct)
    {
        if (!CurrentUserId.HasValue) throw new UnauthorizedDomainException("Not authenticated.");
        var addr = await _db.Addresses.FirstOrDefaultAsync(a => a.Id == id && a.UserId == CurrentUserId.Value && !a.IsDeleted, ct)
            ?? throw new NotFoundException("Address not found.");
        addr.IsDeleted = true;
        addr.DeletedAtUtc = DateTime.UtcNow;
        await _db.SaveChangesAsync(ct);
        return Ok(ApiResponse<string>.Ok("deleted", "Address removed."));
    }
}
