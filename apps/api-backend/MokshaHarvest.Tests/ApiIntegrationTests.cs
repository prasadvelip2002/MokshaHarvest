using System.Net;
using System.Net.Http.Json;
using System.Text.Json;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Diagnostics;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.DependencyInjection.Extensions;
using MokshaHarvest.Application.Common;
using MokshaHarvest.Application.DTOs;
using MokshaHarvest.Infrastructure.Persistence;

namespace MokshaHarvest.Tests;

public class CustomApiFactory : WebApplicationFactory<Program>
{
    private readonly string _dbName = $"mh_api_test_{Guid.NewGuid():N}";

    protected override void ConfigureWebHost(IWebHostBuilder builder)
    {
        builder.UseEnvironment("Testing");
        builder.UseSetting("UseInMemoryDatabase", "true");
        builder.UseSetting("Jwt:Secret", "TEST_SECRET_KEY_MOKSHA_HARVEST_INTEGRATION_TESTS_2026_XYZ!");
        builder.UseSetting("Jwt:Issuer", "MokshaHarvestApi");
        builder.UseSetting("Jwt:Audience", "MokshaHarvestWeb");

        builder.ConfigureServices(services =>
        {
            services.RemoveAll<DbContextOptions<AppDbContext>>();
            services.AddDbContext<AppDbContext>(options =>
                options.UseInMemoryDatabase(_dbName)
                    .ConfigureWarnings(w => w.Ignore(InMemoryEventId.TransactionIgnoredWarning)));

            using var sp = services.BuildServiceProvider();
            using var scope = sp.CreateScope();
            var env = scope.ServiceProvider.GetRequiredService<IWebHostEnvironment>();
            DbInitializer.SeedAsync(scope.ServiceProvider, env).GetAwaiter().GetResult();
        });
    }
}

public class ApiIntegrationTests : IClassFixture<CustomApiFactory>
{
    private readonly HttpClient _client;
    private static readonly JsonSerializerOptions JsonOpts = new(JsonSerializerDefaults.Web);

    public ApiIntegrationTests(CustomApiFactory factory)
    {
        _client = factory.CreateClient();
    }

    [Fact]
    public async Task CatalogueEndpoints_Return5Categories_And_19UniqueProducts()
    {
        var catRes = await _client.GetFromJsonAsync<ApiResponse<List<CategoryDto>>>("/api/v1/categories", JsonOpts);
        Assert.NotNull(catRes);
        Assert.True(catRes!.Success);
        Assert.Equal(5, catRes.Data!.Count);

        var prodRes = await _client.GetFromJsonAsync<ApiResponse<PagedResult<ProductSummaryDto>>>("/api/v1/products?pageSize=25", JsonOpts);
        Assert.NotNull(prodRes);
        Assert.True(prodRes!.Success);
        Assert.Equal(19, prodRes.Data!.TotalCount);

        // Verify Ragi Millets Malt has exact 15 ingredients and allergens
        var ragiRes = await _client.GetFromJsonAsync<ApiResponse<ProductDetailDto>>("/api/v1/products/ragi-millets-malt", JsonOpts);
        Assert.NotNull(ragiRes?.Data);
        Assert.Equal(15, ragiRes!.Data!.Ingredients.Count);
        Assert.Contains(ragiRes.Data.Ingredients, i => i.Name == "Ajwain");
        Assert.Contains(ragiRes.Data.Allergens, a => a.AllergenName.Contains("Wheat"));
    }

    [Fact]
    public async Task AdminDashboard_WithoutToken_ReturnsUnauthorized()
    {
        var response = await _client.GetAsync("/api/v1/admin/dashboard");
        Assert.Equal(HttpStatusCode.Unauthorized, response.StatusCode);
    }

    [Fact]
    public async Task AuthRegister_And_ProtectedProfile_Works()
    {
        var regPayload = new RegisterRequestDto("Meera Nair", "meera.test@moksha.in", "9876543219", "TestPass@2026");
        var regResp = await _client.PostAsJsonAsync("/api/v1/auth/register", regPayload);
        regResp.EnsureSuccessStatusCode();

        var authBody = await regResp.Content.ReadFromJsonAsync<ApiResponse<AuthResponseDto>>(JsonOpts);
        Assert.NotNull(authBody?.Data?.AccessToken);

        using var req = new HttpRequestMessage(HttpMethod.Get, "/api/v1/customer/profile");
        req.Headers.Authorization = new System.Net.Http.Headers.AuthenticationHeaderValue("Bearer", authBody!.Data!.AccessToken);
        var profileResp = await _client.SendAsync(req);
        profileResp.EnsureSuccessStatusCode();

        // Customer role must receive 403 Forbidden on admin dashboard
        using var adminReq = new HttpRequestMessage(HttpMethod.Get, "/api/v1/admin/dashboard");
        adminReq.Headers.Authorization = new System.Net.Http.Headers.AuthenticationHeaderValue("Bearer", authBody.Data.AccessToken);
        var adminResp = await _client.SendAsync(adminReq);
        Assert.Equal(HttpStatusCode.Forbidden, adminResp.StatusCode);
    }

    [Fact]
    public async Task ProductDetail_Handles50ConcurrentRequests_WithCacheAndCoalescing()
    {
        var tasks = Enumerable.Range(0, 50)
            .Select(_ => _client.GetAsync("/api/v1/products/ragi-millets-malt"))
            .ToArray();

        var responses = await Task.WhenAll(tasks);
        Assert.All(responses, r => Assert.Equal(HttpStatusCode.OK, r.StatusCode));

        foreach (var r in responses)
        {
            var body = await r.Content.ReadFromJsonAsync<ApiResponse<ProductDetailDto>>(JsonOpts);
            Assert.NotNull(body?.Data);
            Assert.Equal("ragi-millets-malt", body!.Data!.Slug);
            Assert.Equal(15, body.Data.Ingredients.Count);
        }

        // Verify Cache-Control header is set for browser/CDN caching
        Assert.Contains(responses, r => r.Headers.CacheControl?.Public == true);
    }
}
