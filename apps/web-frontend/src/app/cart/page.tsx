"use client";

import React, { useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { ArrowRight, Heart, Minus, Plus, ShoppingBag, Tag, Trash2 } from "lucide-react";
import { useCart, useCartActions } from "@/hooks/useCartWishlist";
import { formatInr, formatPackagingLabel } from "@/lib/utils";

export default function CartPage() {
  const { data: cart, isLoading } = useCart();
  const { updateQty, removeItem, applyCoupon, removeCoupon, toggleWishlist } = useCartActions();
  const [couponCode, setCouponCode] = useState("");

  const handleMoveToWishlist = async (itemId: string, productId: string, variantId: string) => {
    await toggleWishlist.mutateAsync({ productId, variantId, isWishlisted: false });
    await removeItem.mutateAsync(itemId);
  };

  if (isLoading) {
    return (
      <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="h-64 animate-pulse rounded-2xl bg-[#E5DFD2]/60" />
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
      <h1 className="font-editorial text-3xl font-bold text-[#0B3825] sm:text-4xl">
        Shopping Basket
      </h1>

      {!cart || cart.items.length === 0 ? (
        <div className="mt-8 rounded-2xl border border-[#E5DFD2] bg-[#FCF9F2] p-12 text-center">
          <ShoppingBag className="mx-auto h-12 w-12 text-[#0B3825]" />
          <h2 className="font-editorial mt-4 text-2xl font-bold text-[#202B23]">
            Your basket is empty
          </h2>
          <p className="mt-2 text-sm text-[#68736B]">
            Add homemade pickles, Karnataka chutney powders, healthy powders, or millets to begin.
          </p>
          <Link
            href="/shop"
            className="mt-6 inline-flex items-center gap-2 rounded-xl bg-[#0B3825] px-6 py-3 text-sm font-semibold text-[#F8F3E7]"
          >
            Continue Shopping <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
      ) : (
        <div className="mt-8 grid gap-8 lg:grid-cols-12">
          <div className="space-y-4 lg:col-span-8">
            {cart.items.map((item) => (
              <div
                key={item.id}
                className="flex flex-col gap-4 rounded-2xl border border-[#E5DFD2] bg-[#FCF9F2] p-4 sm:flex-row sm:items-center"
              >
                <Link
                  href={`/products/${item.productSlug}`}
                  className="relative h-24 w-24 shrink-0 overflow-hidden rounded-xl border border-[#E5DFD2] bg-white"
                >
                  <Image src={item.imageUrl} alt={item.productName} fill className="object-cover" />
                </Link>

                <div className="flex-1">
                  <Link
                    href={`/products/${item.productSlug}`}
                    className="font-editorial text-lg font-bold text-[#0B3825] hover:underline"
                  >
                    {item.productName}
                  </Link>
                  <p className="text-xs text-[#68736B]">
                    {item.variantLabel} • {formatPackagingLabel(item.packagingType)} • SKU: {item.sku}
                  </p>
                  <div className="mt-2 flex flex-wrap gap-3 text-xs">
                    <button
                      type="button"
                      onClick={() => handleMoveToWishlist(item.id, item.productId, item.productVariantId)}
                      className="inline-flex items-center gap-1 font-medium text-[#0B3825] hover:underline"
                    >
                      <Heart className="h-3.5 w-3.5" /> Move to Wishlist
                    </button>
                    <button
                      type="button"
                      onClick={() => removeItem.mutate(item.id)}
                      className="inline-flex items-center gap-1 font-medium text-[#801D35] hover:underline"
                    >
                      <Trash2 className="h-3.5 w-3.5" /> Remove
                    </button>
                  </div>
                </div>

                <div className="flex items-center justify-between gap-4 sm:flex-col sm:items-end">
                  <div className="inline-flex items-center rounded-lg border border-[#E5DFD2] bg-white">
                    <button
                      type="button"
                      aria-label="Decrease quantity"
                      onClick={() => updateQty.mutate({ itemId: item.id, quantity: item.quantity - 1 })}
                      className="px-2.5 py-1.5"
                    >
                      <Minus className="h-3.5 w-3.5" />
                    </button>
                    <span className="min-w-[28px] text-center text-xs font-bold">{item.quantity}</span>
                    <button
                      type="button"
                      aria-label="Increase quantity"
                      disabled={item.quantity >= item.availableStock}
                      onClick={() => updateQty.mutate({ itemId: item.id, quantity: item.quantity + 1 })}
                      className="px-2.5 py-1.5 disabled:opacity-40"
                    >
                      <Plus className="h-3.5 w-3.5" />
                    </button>
                  </div>
                  <div className="text-right">
                    <div className="text-base font-bold text-[#0B3825]">{formatInr(item.lineTotal)}</div>
                    <div className="text-[11px] text-[#68736B]">{formatInr(item.unitPrice)} each</div>
                  </div>
                </div>
              </div>
            ))}
          </div>

          <aside className="rounded-2xl border border-[#E5DFD2] bg-[#FCF9F2] p-6 lg:col-span-4 lg:self-start">
            <h2 className="font-editorial text-xl font-bold text-[#0B3825]">Order Summary</h2>

            {/* Coupon */}
            <div className="mt-4">
              {cart.appliedCouponCode ? (
                <div className="flex items-center justify-between rounded-xl border border-[#71843C]/40 bg-[#F8F3E7] px-3 py-2 text-xs">
                  <span className="inline-flex items-center gap-1.5 font-semibold text-[#0B3825]">
                    <Tag className="h-3.5 w-3.5 text-[#71843C]" />
                    {cart.appliedCouponCode} applied
                  </span>
                  <button
                    type="button"
                    onClick={() => removeCoupon.mutate()}
                    className="font-semibold text-[#801D35] hover:underline"
                  >
                    Remove
                  </button>
                </div>
              ) : (
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    if (couponCode.trim()) applyCoupon.mutate(couponCode.trim());
                  }}
                  className="flex gap-2"
                >
                  <input
                    type="text"
                    placeholder="Coupon code (e.g. MOKSHADEMO10)"
                    value={couponCode}
                    onChange={(e) => setCouponCode(e.target.value.toUpperCase())}
                    className="flex-1 rounded-lg border border-[#E5DFD2] bg-white px-3 py-2 text-xs uppercase outline-none focus:border-[#0B3825]"
                  />
                  <button
                    type="submit"
                    className="rounded-lg border border-[#0B3825] px-3 py-2 text-xs font-semibold text-[#0B3825]"
                  >
                    Apply
                  </button>
                </form>
              )}
            </div>

            <div className="mt-5 space-y-2.5 border-t border-[#E5DFD2] pt-4 text-sm">
              <div className="flex justify-between text-[#68736B]">
                <span>Subtotal ({cart.totalItems} items)</span>
                <span>{formatInr(cart.subtotal)}</span>
              </div>
              {cart.discountAmount > 0 && (
                <div className="flex justify-between text-[#71843C]">
                  <span>Coupon Discount</span>
                  <span>-{formatInr(cart.discountAmount)}</span>
                </div>
              )}
              <div className="flex justify-between text-[#68736B]">
                <span>Included GST</span>
                <span>{formatInr(cart.taxAmount)}</span>
              </div>
              <div className="flex justify-between text-[#68736B]">
                <span>Estimated Shipping</span>
                <span>{cart.shippingEstimate === 0 ? "Free" : formatInr(cart.shippingEstimate)}</span>
              </div>
              <div className="flex justify-between border-t border-[#E5DFD2] pt-3 text-lg font-bold text-[#0B3825]">
                <span>Total</span>
                <span>{formatInr(cart.totalAmount)}</span>
              </div>
            </div>

            <Link
              href="/checkout"
              className="mt-6 flex w-full items-center justify-center gap-2 rounded-xl bg-[#0B3825] px-6 py-3.5 text-sm font-semibold text-[#F8F3E7] hover:bg-[#07281A]"
            >
              Proceed to Checkout <ArrowRight className="h-4 w-4" />
            </Link>
            <Link
              href="/shop"
              className="mt-3 block text-center text-xs font-semibold text-[#0B3825] hover:underline"
            >
              Continue Shopping
            </Link>
          </aside>
        </div>
      )}
    </div>
  );
}
