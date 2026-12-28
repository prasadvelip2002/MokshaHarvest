"use client";

import React, { useEffect, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { ShoppingBag, X } from "lucide-react";
import { useCartUiStore } from "@/stores/useCartUiStore";
import { useCartActions } from "@/hooks/useCartWishlist";
import { formatInr, formatPackagingLabel } from "@/lib/utils";

export function QuickViewModal() {
  const { quickViewProduct, quickViewVariantId, closeQuickView } = useCartUiStore();
  if (!quickViewProduct) return null;

  return (
    <QuickViewModalInner
      key={`${quickViewProduct.id}-${quickViewVariantId ?? ""}`}
      quickViewProduct={quickViewProduct}
      initialVariantId={quickViewVariantId}
      closeQuickView={closeQuickView}
    />
  );
}

function QuickViewModalInner({
  quickViewProduct,
  initialVariantId,
  closeQuickView,
}: {
  quickViewProduct: NonNullable<ReturnType<typeof useCartUiStore.getState>["quickViewProduct"]>;
  initialVariantId: string | null;
  closeQuickView: () => void;
}) {
  const { addToCart } = useCartActions();
  const [selectedVariantId, setSelectedVariantId] = useState(
    initialVariantId ?? quickViewProduct.variants[0]?.id ?? ""
  );

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") closeQuickView();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [closeQuickView]);

  const variant =
    quickViewProduct.variants.find((v) => v.id === selectedVariantId) ??
    quickViewProduct.variants[0];

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#202B23]/55 p-3 backdrop-blur-xs sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label={`Quick view ${quickViewProduct.name}`}
      onClick={(e) => {
        if (e.target === e.currentTarget) closeQuickView();
      }}
    >
      <div className="relative grid max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-[#E5DFD2] bg-[#FCF9F2] shadow-2xl md:grid-cols-2">
        <button
          type="button"
          onClick={closeQuickView}
          aria-label="Close quick view"
          className="absolute right-3 top-3 z-10 rounded-full bg-white/95 p-1.5 text-[#202B23] shadow-sm hover:bg-white"
        >
          <X className="h-5 w-5" />
        </button>

        <div className="relative aspect-square max-h-72 w-full bg-[#F8F3E7] md:max-h-none">
          <Image
            src={quickViewProduct.primaryImageUrl}
            alt={quickViewProduct.name}
            fill
            className="object-cover"
          />
        </div>

        <div className="flex flex-col p-5 sm:p-6">
          <span className="text-xs font-semibold uppercase tracking-[0.12em] text-[#71843C]">
            {quickViewProduct.categoryName}
          </span>
          <h3 className="font-editorial mt-1 text-2xl font-bold text-[#0B3825]">
            {quickViewProduct.name}
          </h3>
          <p className="mt-2 text-sm leading-relaxed text-[#68736B]">
            {quickViewProduct.shortDescription}
          </p>

          {quickViewProduct.variants.length > 0 && (
            <div className="mt-4">
              <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-[#202B23]">
                Select Pack Size
              </p>
              <div className="flex flex-wrap gap-2">
                {quickViewProduct.variants.map((v) => (
                  <button
                    key={v.id}
                    type="button"
                    onClick={() => setSelectedVariantId(v.id)}
                    className={`rounded-lg border px-3 py-1.5 text-xs font-medium transition ${
                      v.id === variant?.id
                        ? "border-[#0B3825] bg-[#0B3825] text-[#F8F3E7]"
                        : "border-[#E5DFD2] bg-white text-[#202B23] hover:border-[#0B3825]"
                    }`}
                  >
                    {v.variantLabel}
                  </button>
                ))}
              </div>
              {variant && (
                <p className="mt-2 text-xs text-[#68736B]">
                  Packaging: {formatPackagingLabel(variant.packagingType)}
                </p>
              )}
            </div>
          )}

          <div className="mt-auto pt-6">
            {variant && (
              <div className="mb-4 flex items-baseline gap-2.5">
                <span className="text-2xl font-bold text-[#0B3825]">
                  {formatInr(variant.sellingPrice)}
                </span>
                {variant.mrp > variant.sellingPrice && (
                  <span className="text-sm text-[#68736B] line-through">
                    {formatInr(variant.mrp)}
                  </span>
                )}
                {variant.isDemoPrice && (
                  <span className="text-[11px] text-[#68736B]">(Demo Price)</span>
                )}
              </div>
            )}

            <div className="flex flex-col gap-2">
              <button
                type="button"
                disabled={!variant?.isInStock || addToCart.isPending}
                onClick={async () => {
                  if (!variant) return;
                  try {
                    await addToCart.mutateAsync({ variantId: variant.id, quantity: 1 });
                    closeQuickView();
                  } catch {
                    // error toast already displayed by mutation onError
                  }
                }}
                className="inline-flex items-center justify-center gap-2 rounded-lg bg-[#0B3825] px-4 py-3 text-sm font-semibold text-[#F8F3E7] hover:bg-[#07281A] disabled:bg-[#E5DFD2] disabled:text-[#68736B]"
              >
                <ShoppingBag className="h-4 w-4" />
                {variant?.isInStock ? "Add to Basket" : "Out of Stock"}
              </button>
              <Link
                href={`/products/${quickViewProduct.slug}`}
                onClick={closeQuickView}
                className="inline-flex items-center justify-center rounded-lg border border-[#E5DFD2] px-4 py-2 text-xs font-semibold text-[#202B23] hover:border-[#0B3825]"
              >
                View Full Product Details &amp; Ingredients
              </Link>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
