using System.Collections.Concurrent;
using Microsoft.AspNetCore.OutputCaching;
using Microsoft.Extensions.Caching.Memory;
using MokshaHarvest.Application.Interfaces;

namespace MokshaHarvest.Api.Services;

/// <summary>
/// Thread-safe in-memory cache with single-flight request coalescing (anti-stampede)
/// and ASP.NET Core OutputCache tag eviction so concurrent clicks on the same product
/// share a single database query.
/// </summary>
public sealed class CatalogueCacheService : ICatalogueCacheInvalidator
{
    public const string CatalogueTag = "catalogue";
    public const string BannersTag = "banners";
    public const string SettingsTag = "settings";

    private readonly IMemoryCache _memoryCache;
    private readonly IOutputCacheStore _outputCacheStore;
    private readonly ConcurrentDictionary<string, Lazy<Task<object?>>> _inFlight = new(StringComparer.OrdinalIgnoreCase);

    // Version counter ensures in-flight misses started before invalidation never repopulate stale entries.
    private long _catalogueVersion;
    private long _bannersVersion;
    private long _settingsVersion;

    public CatalogueCacheService(IMemoryCache memoryCache, IOutputCacheStore outputCacheStore)
    {
        _memoryCache = memoryCache;
        _outputCacheStore = outputCacheStore;
    }

    public async Task<T> GetOrCreateAsync<T>(
        string key,
        string scope,
        TimeSpan ttl,
        Func<CancellationToken, Task<T>> factory,
        CancellationToken callerCt = default)
    {
        var version = GetVersion(scope);
        var versionedKey = $"v{version}:{key}";

        if (_memoryCache.TryGetValue(versionedKey, out T? cached) && cached is not null)
        {
            return cached;
        }

        // Single-flight coalescing: only the first concurrent request executes the DB query.
        // We intentionally do NOT bind the shared query to the first caller's CancellationToken,
        // so one user closing a tab never cancels the query for everyone else waiting.
        var lazyTask = _inFlight.GetOrAdd(
            versionedKey,
            cacheKey => new Lazy<Task<object?>>(async () =>
            {
                try
                {
                    using var timeoutCts = new CancellationTokenSource(TimeSpan.FromSeconds(15));
                    var value = await factory(timeoutCts.Token).ConfigureAwait(false);

                    if (value is not null && GetVersion(scope) == version)
                    {
                        _memoryCache.Set(cacheKey, value, new MemoryCacheEntryOptions
                        {
                            AbsoluteExpirationRelativeToNow = ttl,
                            Size = 1
                        });
                    }

                    return value;
                }
                finally
                {
                    _inFlight.TryRemove(cacheKey, out _);
                }
            }, LazyThreadSafetyMode.ExecutionAndPublication));

        var result = await lazyTask.Value.WaitAsync(callerCt).ConfigureAwait(false);
        return (T)result!;
    }

    public Task InvalidateAllAsync(CancellationToken ct = default)
    {
        Interlocked.Increment(ref _catalogueVersion);
        return _outputCacheStore.EvictByTagAsync(CatalogueTag, ct).AsTask();
    }

    public async Task InvalidateProductAsync(string? slug = null, CancellationToken ct = default)
    {
        // Product lists, related products, and stock badges can all change, so bump catalogue version.
        Interlocked.Increment(ref _catalogueVersion);
        await _outputCacheStore.EvictByTagAsync(CatalogueTag, ct);
        if (!string.IsNullOrWhiteSpace(slug))
        {
            await _outputCacheStore.EvictByTagAsync($"product:{slug.Trim().ToLowerInvariant()}", ct);
        }
    }

    public Task InvalidateBannersAsync(CancellationToken ct = default)
    {
        Interlocked.Increment(ref _bannersVersion);
        return _outputCacheStore.EvictByTagAsync(BannersTag, ct).AsTask();
    }

    public Task InvalidateSettingsAsync(CancellationToken ct = default)
    {
        Interlocked.Increment(ref _settingsVersion);
        return _outputCacheStore.EvictByTagAsync(SettingsTag, ct).AsTask();
    }

    public static string BuildProductsKey(MokshaHarvest.Application.DTOs.ProductFilterQuery q) =>
        $"products:{q.CategorySlug?.Trim().ToLowerInvariant()}:{q.Search?.Trim().ToLowerInvariant()}:{q.MinPrice}:{q.MaxPrice}:{q.InStockOnly}:{q.WeightLabel?.Trim().ToLowerInvariant()}:{q.PackagingType?.Trim().ToLowerInvariant()}:{q.SortBy.Trim().ToLowerInvariant()}:{Math.Max(1, q.Page)}:{Math.Clamp(q.PageSize, 1, 50)}";

    private long GetVersion(string scope) => scope switch
    {
        BannersTag => Interlocked.Read(ref _bannersVersion),
        SettingsTag => Interlocked.Read(ref _settingsVersion),
        _ => Interlocked.Read(ref _catalogueVersion)
    };
}
