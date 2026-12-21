"use client";

import React from "react";
import Link from "next/link";
import Image from "next/image";
import { Heart, ShoppingBag, Trash2 } from "lucide-react";
import { useCartActions, useWishlist } from "@/hooks/useCartWishlist";
import { formatInr } from "@/lib/utils";

export default function WishlistPage() {
  const { data: wishlist, isLoading } = useWishlist();
  const { addToCart, toggleWishlist } = useCartActions();

  const items = wishlist?.items ?? [];

  const moveAllToCart = async () => {
    for (const item of items) {
      if (item.isInStock && item.preferredVariantId) {
        await addToCart.mutateAsync({ variantId: item.preferredVariantId, quantity: 1, silentOpen: true });
      }
    }
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="font-editorial text-3xl font-bold text-[#0B3825]">My Wishlist</h1>
          <p className="mt-1 text-sm text-[#68736B]">{items.length} saved items</p>
        </div>
        {items.some((i) => i.isInStock && i.preferredVariantId) && (
          <button
            type="button"
            onClick={moveAllToCart}
            className="rounded-xl bg-[#0B3825] px-5 py-2.5 text-sm font-semibold text-[#F8F3E7]"
          >
            Move All Available to Cart
          </button>
        )}
      </div>

      {isLoading ? (
        <div className="mt-8 grid grid-cols-2 gap-3 sm:gap-6 lg:grid-cols-4">
          {[1, 2].map((n) => (
            <div key={n} className="h-72 animate-pulse rounded-xl bg-[#E5DFD2]/60" />
          ))}
        </div>
      ) : items.length === 0 ? (
        <div className="mt-8 rounded-2xl border border-[#E5DFD2] bg-[#FCF9F2] p-12 text-center">
          <Heart className="mx-auto h-10 w-10 text-[#801D35]" />
          <h2 className="font-editorial mt-3 text-2xl font-bold text-[#0B3825]">
            Your wishlist is empty
          </h2>
          <p className="mt-2 text-sm text-[#68736B]">
            Save your favourite homemade pickles, chutney powders, and millet blends here.
          </p>
          <Link
            href="/shop"
            className="mt-6 inline-block rounded-xl bg-[#0B3825] px-6 py-3 text-sm font-semibold text-[#F8F3E7]"
          >
            Explore Products
          </Link>
        </div>
      ) : (
        <div className="mt-8 grid grid-cols-2 gap-3 sm:gap-6 lg:grid-cols-4">
          {items.map((item) => (
            <div
              key={item.id}
              className="flex flex-col overflow-hidden rounded-xl border border-[#E5DFD2] bg-[#FCF9F2]"
            >
              <Link href={`/products/${item.productSlug}`} className="relative aspect-square bg-white">
                <Image src={item.imageUrl} alt={item.productName} fill className="object-cover" />
              </Link>
              <div className="flex flex-1 flex-col p-4">
                <span className="text-[11px] font-semibold uppercase tracking-wider text-[#71843C]">
                  {item.categoryName}
                </span>
                <Link
                  href={`/products/${item.productSlug}`}
                  className="font-editorial mt-1 text-lg font-bold text-[#0B3825]"
                >
                  {item.productName}
                </Link>
                {item.preferredVariantLabel && (
                  <p className="text-xs text-[#68736B]">{item.preferredVariantLabel}</p>
                )}
                <div className="mt-2 text-base font-bold text-[#0B3825]">{formatInr(item.price)}</div>

                <div className="mt-auto flex gap-2 pt-4">
                  <button
                    type="button"
                    disabled={!item.isInStock || !item.preferredVariantId}
                    onClick={async () => {
                      if (!item.preferredVariantId) return;
                      await addToCart.mutateAsync({ variantId: item.preferredVariantId, quantity: 1 });
                      await toggleWishlist.mutateAsync({ productId: item.productId, isWishlisted: true });
                    }}
                    className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg bg-[#0B3825] px-3 py-2 text-xs font-semibold text-[#F8F3E7] disabled:bg-[#E5DFD2]"
                  >
                    <ShoppingBag className="h-3.5 w-3.5" /> Move to Cart
                  </button>
                  <button
                    type="button"
                    aria-label="Remove from wishlist"
                    onClick={() => toggleWishlist.mutate({ productId: item.productId, isWishlisted: true })}
                    className="rounded-lg border border-[#E5DFD2] bg-white p-2 text-[#801D35]"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
