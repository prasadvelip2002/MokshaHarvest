import type { ApiResponse, Category, PagedResult, ProductDetail, ProductReview, ProductSummary } from "@/types";

const SERVER_API_BASE_URL = (process.env.NEXT_PUBLIC_API_BASE_URL || "http://localhost:5050").replace(/\/+$/, "");

async function fetchPublicJson<T>(path: string, timeoutMs = 8000): Promise<T | undefined> {
  try {
    const res = await fetch(`${SERVER_API_BASE_URL}/api/v1${path}`, {
      next: { revalidate: 300 },
      signal: AbortSignal.timeout(timeoutMs),
      headers: { Accept: "application/json" },
    });
    if (!res.ok) return undefined;
    const json = (await res.json()) as ApiResponse<T>;
    return json?.success ? json.data : undefined;
  } catch {
    return undefined;
  }
}

export function fetchServerCategories(): Promise<Category[] | undefined> {
  return fetchPublicJson<Category[]>("/categories");
}

export function fetchServerProducts(params: {
  categorySlug?: string;
  pageSize?: number;
  sortBy?: string;
  page?: number;
}): Promise<PagedResult<ProductSummary> | undefined> {
  const qs = new URLSearchParams();
  if (params.categorySlug) qs.set("categorySlug", params.categorySlug);
  if (params.sortBy) qs.set("sortBy", params.sortBy);
  if (params.page) qs.set("page", String(params.page));
  if (params.pageSize) qs.set("pageSize", String(params.pageSize));
  const query = qs.toString();
  return fetchPublicJson<PagedResult<ProductSummary>>(`/products${query ? `?${query}` : ""}`);
}

export function fetchServerReviews(): Promise<ProductReview[] | undefined> {
  return fetchPublicJson<ProductReview[]>("/reviews");
}

export function fetchServerProductBySlug(slug: string): Promise<ProductDetail | undefined> {
  const normalized = slug.trim().toLowerCase();
  if (!normalized) return Promise.resolve(undefined);
  return fetchPublicJson<ProductDetail>(`/products/${encodeURIComponent(normalized)}`);
}
