"use client";

import React, { useState, useSyncExternalStore } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { Filter, Search, SlidersHorizontal, X } from "lucide-react";
import { storefrontApi } from "@/services/storefrontService";
import { useCategories } from "@/hooks/useCartWishlist";
import { ProductCard } from "@/components/shop/ProductCard";
import type { Category, PagedResult, ProductSummary } from "@/types";

const emptySubscribe = () => () => {};

const WEIGHT_FILTERS = ["100g", "250g", "500g"];
const PACKAGING_FILTERS = [
  { label: "Resealable Stand-Up Pouch", value: "StandUpPouch" },
  { label: "Sealed Glass Jar", value: "GlassJar" },
];

export function ShopCatalogueClient({
  initialCategorySlug,
  initialCategories,
  initialProducts,
}: {
  initialCategorySlug?: string;
  initialCategories?: Category[];
  initialProducts?: PagedResult<ProductSummary>;
}) {
  const router = useRouter();
  const searchParams = useSearchParams();

  const [search, setSearch] = useState(searchParams.get("search") ?? "");
  const [categorySlug, setCategorySlug] = useState(initialCategorySlug ?? searchParams.get("category") ?? "");
  const [minPrice, setMinPrice] = useState("");
  const [maxPrice, setMaxPrice] = useState("");
  const [inStockOnly, setInStockOnly] = useState(false);
  const [weightLabel, setWeightLabel] = useState("");
  const [packagingType, setPackagingType] = useState("");
  const [sortBy, setSortBy] = useState(searchParams.get("sortBy") ?? "featured");
  const [page, setPage] = useState(1);
  const [mobileFilterOpen, setMobileFilterOpen] = useState(false);

  const isHydrated = useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false
  );

  const { data: rawCategories } = useCategories(initialCategories);

  const isDefaultFilter =
    !search &&
    categorySlug === (initialCategorySlug ?? "") &&
    !minPrice &&
    !maxPrice &&
    !inStockOnly &&
    !weightLabel &&
    !packagingType &&
    sortBy === "featured" &&
    page === 1;

  const { data: rawData, isLoading: rawLoading } = useQuery({
    queryKey: [
      "products",
      { search, categorySlug, minPrice, maxPrice, inStockOnly, weightLabel, packagingType, sortBy, page },
    ],
    queryFn: () =>
      storefrontApi.getProducts({
        search: search || undefined,
        categorySlug: categorySlug || undefined,
        minPrice: minPrice ? Number(minPrice) : undefined,
        maxPrice: maxPrice ? Number(maxPrice) : undefined,
        inStockOnly: inStockOnly || undefined,
        weightLabel: weightLabel ? `${weightLabel} (Demo)` : undefined,
        packagingType: packagingType || undefined,
        sortBy,
        page,
        pageSize: 12,
      }),
    initialData: isDefaultFilter ? initialProducts : undefined,
    staleTime: 5 * 60 * 1000,
  });

  // Prevent React hydration mismatch when shared QueryClient resolves inside a Suspense boundary
  const fallbackProducts = isDefaultFilter ? initialProducts : undefined;
  const categories = isHydrated ? (rawCategories ?? initialCategories) : initialCategories;
  const data = isHydrated ? (rawData ?? fallbackProducts) : fallbackProducts;
  const isLoading = !data && (!isHydrated || rawLoading);

  const clearAll = () => {
    setSearch("");
    setCategorySlug(initialCategorySlug ?? "");
    setMinPrice("");
    setMaxPrice("");
    setInStockOnly(false);
    setWeightLabel("");
    setPackagingType("");
    setSortBy("featured");
    setPage(1);
    if (!initialCategorySlug) router.push("/shop");
  };

  const activeCategory = categories?.find((c) => c.slug === categorySlug);

  const FilterPanel = (
    <div className="space-y-6">
      <div>
        <h3 className="font-editorial text-sm font-bold uppercase tracking-wider text-[#0B3825]">
          Categories
        </h3>
        <div className="mt-3 space-y-1.5 text-sm">
          <button
            type="button"
            onClick={() => {
              setCategorySlug("");
              setPage(1);
            }}
            className={`block w-full rounded-lg px-3 py-2 text-left transition ${
              !categorySlug ? "bg-[#0B3825] font-semibold text-[#F8F3E7]" : "text-[#202B23] hover:bg-[#E5DFD2]/50"
            }`}
          >
            All Categories
          </button>
          {(categories ?? []).map((cat) => (
            <button
              key={cat.id}
              type="button"
              onClick={() => {
                setCategorySlug(cat.slug);
                setPage(1);
              }}
              className={`flex w-full items-center justify-between rounded-lg px-3 py-2 text-left transition ${
                categorySlug === cat.slug
                  ? "bg-[#0B3825] font-semibold text-[#F8F3E7]"
                  : "text-[#202B23] hover:bg-[#E5DFD2]/50"
              }`}
            >
              <span>{cat.name}</span>
              <span className="text-xs opacity-75">{cat.productCount}</span>
            </button>
          ))}
        </div>
      </div>

      <div>
        <h3 className="font-editorial text-sm font-bold uppercase tracking-wider text-[#0B3825]">
          Price Range (₹)
        </h3>
        <div className="mt-3 grid grid-cols-2 gap-2">
          <input
            type="number"
            min={0}
            placeholder="Min ₹"
            value={minPrice}
            onChange={(e) => {
              setMinPrice(e.target.value);
              setPage(1);
            }}
            className="rounded-lg border border-[#E5DFD2] bg-white px-3 py-2 text-xs outline-none focus:border-[#0B3825]"
          />
          <input
            type="number"
            min={0}
            placeholder="Max ₹"
            value={maxPrice}
            onChange={(e) => {
              setMaxPrice(e.target.value);
              setPage(1);
            }}
            className="rounded-lg border border-[#E5DFD2] bg-white px-3 py-2 text-xs outline-none focus:border-[#0B3825]"
          />
        </div>
      </div>

      <div>
        <h3 className="font-editorial text-sm font-bold uppercase tracking-wider text-[#0B3825]">
          Pack Weight (Demo)
        </h3>
        <div className="mt-3 flex flex-wrap gap-2">
          {WEIGHT_FILTERS.map((w) => (
            <button
              key={w}
              type="button"
              onClick={() => {
                setWeightLabel((prev) => (prev === w ? "" : w));
                setPage(1);
              }}
              className={`rounded-lg border px-3 py-1.5 text-xs font-medium ${
                weightLabel === w
                  ? "border-[#0B3825] bg-[#0B3825] text-[#F8F3E7]"
                  : "border-[#E5DFD2] bg-white text-[#202B23]"
              }`}
            >
              {w}
            </button>
          ))}
        </div>
      </div>

      <div>
        <h3 className="font-editorial text-sm font-bold uppercase tracking-wider text-[#0B3825]">
          Packaging
        </h3>
        <div className="mt-3 space-y-2 text-xs">
          {PACKAGING_FILTERS.map((p) => (
            <label key={p.value} className="flex cursor-pointer items-center gap-2">
              <input
                type="radio"
                name="packaging"
                checked={packagingType === p.value}
                onChange={() => {
                  setPackagingType(p.value);
                  setPage(1);
                }}
              />
              <span>{p.label}</span>
            </label>
          ))}
          {packagingType && (
            <button
              type="button"
              onClick={() => setPackagingType("")}
              className="text-xs font-semibold text-[#801D35] hover:underline"
            >
              Reset Packaging
            </button>
          )}
        </div>
      </div>

      <label className="flex cursor-pointer items-center gap-2 text-sm font-medium text-[#202B23]">
        <input
          type="checkbox"
          checked={inStockOnly}
          onChange={(e) => {
            setInStockOnly(e.target.checked);
            setPage(1);
          }}
        />
        <span>In Stock Only</span>
      </label>

      <button
        type="button"
        onClick={clearAll}
        className="w-full rounded-lg border border-[#E5DFD2] bg-white px-4 py-2 text-xs font-semibold text-[#68736B] hover:border-[#0B3825] hover:text-[#0B3825]"
      >
        Clear All Filters
      </button>
    </div>
  );

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
      {/* Header Banner */}
      <div className="rounded-2xl border border-[#E5DFD2] bg-[#FCF9F2] p-6 sm:p-8">
        <span className="text-xs font-semibold uppercase tracking-[0.18em] text-[#71843C]">
          Moksha Harvest Catalogue
        </span>
        <h1 className="font-editorial mt-1 text-3xl font-bold text-[#0B3825] sm:text-4xl">
          {activeCategory ? activeCategory.name : "All Natural Homemade Products"}
        </h1>
        <p className="mt-2 max-w-2xl text-sm text-[#68736B]">
          {activeCategory
            ? activeCategory.description
            : "Browse all 19 homemade pickles, traditional Karnataka chutney powders, natural food powders, freeze-dried fruits, and 15-grain Ragi Millets Malt."}
        </p>
      </div>

      {/* Controls Bar */}
      <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative flex-1 sm:max-w-sm">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#68736B]" />
          <input
            type="search"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            placeholder="Search products or ingredients..."
            className="w-full rounded-xl border border-[#E5DFD2] bg-white py-2.5 pl-10 pr-4 text-sm outline-none focus:border-[#0B3825]"
          />
        </div>

        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => setMobileFilterOpen(true)}
            className="inline-flex items-center gap-2 rounded-xl border border-[#E5DFD2] bg-white px-4 py-2.5 text-sm font-medium text-[#202B23] lg:hidden"
          >
            <SlidersHorizontal className="h-4 w-4" /> Filters
          </button>

          <span className="text-xs font-medium text-[#68736B]">
            {isLoading ? "Loading..." : `${data?.totalCount ?? 0} results`}
          </span>

          <select
            aria-label="Sort products"
            value={sortBy}
            onChange={(e) => {
              setSortBy(e.target.value);
              setPage(1);
            }}
            className="rounded-xl border border-[#E5DFD2] bg-white px-3 py-2.5 text-sm text-[#202B23] outline-none focus:border-[#0B3825]"
          >
            <option value="featured">Featured</option>
            <option value="popular">Best Selling</option>
            <option value="newest">Newest</option>
            <option value="price_asc">Price: Low to High</option>
            <option value="price_desc">Price: High to Low</option>
            <option value="rating">Highest Rated</option>
          </select>
        </div>
      </div>

      {/* Grid + Sidebar */}
      <div className="mt-8 grid gap-8 lg:grid-cols-12">
        <aside className="hidden rounded-2xl border border-[#E5DFD2] bg-[#FCF9F2] p-5 lg:col-span-3 lg:block lg:self-start">
          {FilterPanel}
        </aside>

        <div className="lg:col-span-9">
          {isLoading ? (
            <div className="grid grid-cols-2 gap-3 sm:gap-6 xl:grid-cols-3">
              {[1, 2, 3, 4, 5, 6].map((i) => (
                <div key={i} className="h-72 animate-pulse rounded-xl bg-[#E5DFD2]/60 sm:h-96" />
              ))}
            </div>
          ) : !data || data.items.length === 0 ? (
            <div className="rounded-2xl border border-[#E5DFD2] bg-[#FCF9F2] p-12 text-center">
              <Filter className="mx-auto h-10 w-10 text-[#68736B]" />
              <h2 className="font-editorial mt-3 text-2xl font-bold text-[#0B3825]">
                No matching products found
              </h2>
              <p className="mt-2 text-sm text-[#68736B]">
                Try clearing some filters or searching for another ingredient or category.
              </p>
              <button
                type="button"
                onClick={clearAll}
                className="mt-5 rounded-xl bg-[#0B3825] px-6 py-2.5 text-sm font-semibold text-[#F8F3E7]"
              >
                Reset All Filters
              </button>
            </div>
          ) : (
            <>
              <div className="grid grid-cols-2 gap-3 sm:gap-6 xl:grid-cols-3">
                {data.items.map((product) => (
                  <ProductCard key={product.id} product={product} />
                ))}
              </div>

              {data.totalPages > 1 && (
                <div className="mt-10 flex items-center justify-center gap-2">
                  {Array.from({ length: data.totalPages }).map((_, idx) => {
                    const p = idx + 1;
                    return (
                      <button
                        key={p}
                        type="button"
                        onClick={() => setPage(p)}
                        className={`h-10 min-w-[40px] rounded-lg border px-3 text-sm font-semibold ${
                          page === p
                            ? "border-[#0B3825] bg-[#0B3825] text-[#F8F3E7]"
                            : "border-[#E5DFD2] bg-white text-[#202B23]"
                        }`}
                      >
                        {p}
                      </button>
                    );
                  })}
                </div>
              )}
            </>
          )}
        </div>
      </div>

      {/* Mobile Filter Drawer */}
      {mobileFilterOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div className="fixed inset-0 bg-[#202B23]/50" onClick={() => setMobileFilterOpen(false)} />
          <div className="relative z-10 h-full w-80 max-w-[85vw] overflow-y-auto bg-[#F8F3E7] p-6">
            <div className="mb-5 flex items-center justify-between border-b border-[#E5DFD2] pb-3">
              <span className="font-editorial text-lg font-bold text-[#0B3825]">Filter Products</span>
              <button type="button" onClick={() => setMobileFilterOpen(false)} aria-label="Close filters">
                <X className="h-5 w-5" />
              </button>
            </div>
            {FilterPanel}
          </div>
        </div>
      )}
    </div>
  );
}
