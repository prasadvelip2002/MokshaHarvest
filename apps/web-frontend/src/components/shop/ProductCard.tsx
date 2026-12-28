"use client";

import React, { useCallback, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { useQueryClient } from "@tanstack/react-query";
import { Eye, Heart, ShoppingBag, Star, Zap } from "lucide-react";
import type { ProductSummary } from "@/types";
import { formatInr } from "@/lib/utils";
import { useCartActions, useWishlist } from "@/hooks/useCartWishlist";
import { useCartUiStore } from "@/stores/useCartUiStore";
import { storefrontApi } from "@/services/storefrontService";

export function ProductCard({ product }: { product: ProductSummary }) {
  const router = useRouter();
  const qc = useQueryClient();
  const { addToCart, toggleWishlist } = useCartActions();
  const { data: wishlist } = useWishlist();
  const { openQuickView } = useCartUiStore();

  const prefetchProduct = useCallback(() => {
    void qc.prefetchQuery({
      queryKey: ["product", product.slug],
      queryFn: () => storefrontApi.getProductBySlug(product.slug),
      staleTime: 2 * 60 * 1000,
    });
  }, [qc, product.slug]);

  const [selectedVariantId, setSelectedVariantId] = useState<string>(
    product.variants[0]?.id ?? ""
  );

  const selectedVariant =
    product.variants.find((v) => v.id === selectedVariantId) ?? product.variants[0];

  const isWishlisted = Boolean(
    wishlist?.items.some((item) => item.productId === product.id)
  );

  const handleBuyNow = async () => {
    if (!selectedVariant) return;
    try {
      await addToCart.mutateAsync({ variantId: selectedVariant.id, quantity: 1, silentOpen: true });
      router.push("/checkout");
    } catch {
      // error toast already displayed by mutation onError
    }
  };

  return (
    <article className="group flex flex-col overflow-hidden rounded-xl border border-[#E5DFD2] bg-[#FCF9F2] transition-all duration-300 hover:-translate-y-0.5 hover:border-[#C89B3C]/60 hover:shadow-[0_14px_34px_rgba(11,56,37,0.08)]">
      <div className="relative aspect-square w-full overflow-hidden bg-[#F8F3E7]">
        <Link
          href={`/products/${product.slug}`}
          onMouseEnter={prefetchProduct}
          onFocus={prefetchProduct}
          onTouchStart={prefetchProduct}
          className="block h-full w-full"
        >
          <Image
            src={product.primaryImageUrl}
            alt={product.name}
            fill
            unoptimized={product.primaryImageUrl.toLowerCase().endsWith(".svg")}
            sizes="(max-width: 640px) 50vw, (max-width: 1024px) 33vw, 25vw"
            className="object-cover transition-transform duration-500 group-hover:scale-105"
          />
        </Link>

        {/* Badges */}
        <div className="absolute left-2 top-2 flex flex-col gap-1 sm:left-3 sm:top-3 sm:gap-1.5">
          {product.isBestSeller && (
            <span className="rounded-full bg-[#0B3825] px-2 py-0.5 text-[10px] font-medium tracking-wide text-[#F8F3E7] sm:px-2.5 sm:text-[11px]">
              Best Seller
            </span>
          )}
          {selectedVariant && selectedVariant.discountPercent > 0 && (
            <span className="rounded-full bg-[#801D35] px-2 py-0.5 text-[10px] font-medium text-white sm:px-2.5 sm:text-[11px]">
              {selectedVariant.discountPercent}% Off
            </span>
          )}
          {!product.isInStock && (
            <span className="rounded-full bg-[#593822] px-2 py-0.5 text-[10px] font-medium text-white sm:px-2.5 sm:text-[11px]">
              Out of Stock
            </span>
          )}
        </div>

        {/* Floating Quick Actions */}
        <div className="absolute right-2 top-2 flex flex-col gap-1.5 sm:right-3 sm:top-3 sm:gap-2">
          <button
            type="button"
            aria-label={isWishlisted ? "Remove from wishlist" : "Add to wishlist"}
            onClick={() =>
              toggleWishlist.mutate({
                productId: product.id,
                variantId: selectedVariant?.id,
                isWishlisted,
              })
            }
            className="flex h-7 w-7 items-center justify-center rounded-full border border-[#E5DFD2] bg-white/90 text-[#202B23] shadow-sm backdrop-blur-sm transition hover:border-[#0B3825] hover:text-[#801D35] sm:h-9 sm:w-9"
          >
            <Heart className={`h-3.5 w-3.5 sm:h-4 sm:w-4 ${isWishlisted ? "fill-[#801D35] text-[#801D35]" : ""}`} />
          </button>
          <button
            type="button"
            aria-label={`Quick view ${product.name}`}
            onClick={() => openQuickView(product, selectedVariant?.id)}
            className="flex h-7 w-7 items-center justify-center rounded-full border border-[#E5DFD2] bg-white/90 text-[#202B23] shadow-sm backdrop-blur-sm transition hover:border-[#0B3825] hover:text-[#0B3825] sm:h-9 sm:w-9"
          >
            <Eye className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
          </button>
        </div>
      </div>

      <div className="flex flex-1 flex-col p-2.5 sm:p-4">
        <div className="mb-1 flex items-center justify-between gap-1.5">
          <Link
            href={`/shop/${product.categorySlug}`}
            className="truncate text-[10px] font-semibold uppercase tracking-[0.1em] text-[#71843C] sm:text-[11px] sm:tracking-[0.12em]"
          >
            {product.categoryName}
          </Link>
          {product.reviewCount > 0 && (
            <span className="inline-flex shrink-0 items-center gap-1 text-[11px] font-medium text-[#202B23] sm:text-xs">
              <Star className="h-3 w-3 fill-[#C89B3C] text-[#C89B3C] sm:h-3.5 sm:w-3.5" />
              {product.averageRating.toFixed(1)}
            </span>
          )}
        </div>

        <Link
          href={`/products/${product.slug}`}
          onMouseEnter={prefetchProduct}
          onFocus={prefetchProduct}
          onTouchStart={prefetchProduct}
          className="font-editorial line-clamp-2 text-sm font-semibold leading-snug text-[#202B23] transition group-hover:text-[#0B3825] sm:text-lg"
        >
          {product.name}
        </Link>

        <p className="mt-1 hidden text-xs leading-relaxed text-[#68736B] sm:line-clamp-2 sm:block">
          {product.shortDescription}
        </p>

        {/* Variant selector pills */}
        {product.variants.length > 0 && (
          <div className="mt-2 flex flex-wrap gap-1 sm:mt-3 sm:gap-1.5">
            {product.variants.slice(0, 3).map((v) => {
              const active = v.id === selectedVariant?.id;
              return (
                <button
                  key={v.id}
                  type="button"
                  onClick={() => setSelectedVariantId(v.id)}
                  className={`rounded-md border px-1.5 py-0.5 text-[10px] font-medium transition sm:px-2 sm:text-[11px] ${
                    active
                      ? "border-[#0B3825] bg-[#0B3825] text-[#F8F3E7]"
                      : "border-[#E5DFD2] bg-white text-[#202B23] hover:border-[#0B3825]"
                  }`}
                >
                  {v.variantLabel.replace(" (Demo)", "")}
                </button>
              );
            })}
          </div>
        )}

        <div className="mt-auto pt-3 sm:pt-4">
          <div className="mb-2.5 flex flex-wrap items-baseline gap-1.5 sm:mb-3 sm:gap-2">
            <span className="text-base font-bold text-[#0B3825] sm:text-lg">
              {formatInr(selectedVariant?.sellingPrice ?? product.startingPrice)}
            </span>
            {selectedVariant && selectedVariant.mrp > selectedVariant.sellingPrice && (
              <span className="text-[11px] text-[#68736B] line-through sm:text-xs">
                {formatInr(selectedVariant.mrp)}
              </span>
            )}
            {selectedVariant?.isDemoPrice && (
              <span className="ml-auto hidden text-[10px] uppercase tracking-wider text-[#68736B] sm:inline">
                Demo Price
              </span>
            )}
          </div>

          <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-5 sm:gap-2">
            <button
              type="button"
              disabled={!selectedVariant?.isInStock || addToCart.isPending}
              onClick={() =>
                selectedVariant && addToCart.mutate({ variantId: selectedVariant.id, quantity: 1 })
              }
              className="inline-flex items-center justify-center gap-1 rounded-lg bg-[#0B3825] px-2.5 py-2 text-[11px] font-semibold text-[#F8F3E7] transition hover:bg-[#07281A] disabled:cursor-not-allowed disabled:bg-[#E5DFD2] disabled:text-[#68736B] sm:col-span-3 sm:gap-1.5 sm:px-3 sm:py-2.5 sm:text-xs"
            >
              <ShoppingBag className="h-3.5 w-3.5 shrink-0" />
              <span>{selectedVariant?.isInStock ? "Add to Cart" : "Unavailable"}</span>
            </button>
            <button
              type="button"
              disabled={!selectedVariant?.isInStock || addToCart.isPending}
              onClick={handleBuyNow}
              className="inline-flex items-center justify-center gap-1 rounded-lg border border-[#0B3825] bg-transparent px-2 py-2 text-[11px] font-semibold text-[#0B3825] transition hover:bg-[#0B3825]/5 disabled:cursor-not-allowed disabled:border-[#E5DFD2] disabled:text-[#68736B] sm:col-span-2 sm:px-2.5 sm:py-2.5 sm:text-xs"
            >
              <Zap className="h-3.5 w-3.5 shrink-0" />
              <span>Buy Now</span>
            </button>
          </div>
        </div>
      </div>
    </article>
  );
}
