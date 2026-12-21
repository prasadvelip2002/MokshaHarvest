using System.Security.Claims;
using Microsoft.AspNetCore.Mvc;

namespace MokshaHarvest.Api.Controllers;

[ApiController]
public abstract class BaseApiController : ControllerBase
{
    protected Guid? CurrentUserId
    {
        get
        {
            var raw = User.FindFirstValue(ClaimTypes.NameIdentifier) ?? User.FindFirstValue("sub");
            return Guid.TryParse(raw, out var id) ? id : null;
        }
    }

    protected bool IsAdminUser =>
        User.IsInRole("Admin") || User.IsInRole("SuperAdmin") || User.IsInRole("OrderManager");

    protected string? ResolveGuestToken(string? explicitToken = null)
    {
        if (!string.IsNullOrWhiteSpace(explicitToken)) return explicitToken.Trim();
        if (Request.Headers.TryGetValue("X-Guest-Token", out var headerToken) && !string.IsNullOrWhiteSpace(headerToken))
            return headerToken.ToString().Trim();
        if (Request.Cookies.TryGetValue("mh_guest_token", out var cookieToken) && !string.IsNullOrWhiteSpace(cookieToken))
            return cookieToken.Trim();
        return null;
    }
}
