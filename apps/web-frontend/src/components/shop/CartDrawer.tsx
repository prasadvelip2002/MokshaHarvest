"use client";

import React from "react";
import Link from "next/link";
import Image from "next/image";
import { AnimatePresence, motion } from "framer-motion";
import { ArrowRight, Minus, Plus, ShoppingBag, Trash2, X } from "lucide-react";
import { useCart, useCartActions } from "@/hooks/useCartWishlist";
import { useCartUiStore } from "@/stores/useCartUiStore";
import { formatInr } from "@/lib/utils";

export function CartDrawer() {
  const { isCartOpen, closeCart } = useCartUiStore();
  const { data: cart, isLoading } = useCart();
  const { updateQty, removeItem } = useCartActions();

  return (
    <AnimatePresence>
      {isCartOpen && (
        <div className="fixed inset-0 z-50 flex justify-end">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={closeCart}
            className="fixed inset-0 bg-[#202B23]/45 backdrop-blur-[2px]"
          />
          <motion.aside
            initial={{ x: "100%" }}
            animate={{ x: 0 }}
            exit={{ x: "100%" }}
            transition={{ type: "spring", damping: 28, stiffness: 260 }}
            className="relative z-10 flex h-full w-full max-w-md flex-col bg-[#F8F3E7] shadow-2xl"
            aria-label="Shopping Cart Drawer"
          >
            <div className="flex items-center justify-between border-b border-[#E5DFD2] bg-[#FCF9F2] px-6 py-4">
              <div className="flex items-center gap-2.5">
                <ShoppingBag className="h-5 w-5 text-[#0B3825]" />
                <h2 className="font-editorial text-xl font-semibold text-[#0B3825]">
                  Your Basket ({cart?.totalItems ?? 0})
                </h2>
              </div>
              <button
                type="button"
                onClick={closeCart}
                aria-label="Close cart drawer"
                className="rounded-lg p-1.5 text-[#68736B] transition hover:bg-[#E5DFD2]/50 hover:text-[#202B23]"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto px-6 py-5">
              {isLoading ? (
                <div className="space-y-4">
                  {[1, 2].map((i) => (
                    <div key={i} className="h-24 animate-pulse rounded-xl bg-[#E5DFD2]/60" />
                  ))}
                </div>
              ) : !cart || cart.items.length === 0 ? (
                <div className="flex h-full flex-col items-center justify-center text-center">
                  <div className="mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-[#E5DFD2]/60 text-[#0B3825]">
                    <ShoppingBag className="h-8 w-8" />
                  </div>
                  <h3 className="font-editorial text-xl font-semibold text-[#202B23]">
                    Your basket is empty
                  </h3>
                  <p className="mt-2 max-w-xs text-sm text-[#68736B]">
                    Explore homemade pickles, traditional Karnataka chutney powders, and natural food powders.
                  </p>
                  <Link
                    href="/shop"
                    onClick={closeCart}
                    className="mt-6 inline-flex items-center gap-2 rounded-lg bg-[#0B3825] px-5 py-2.5 text-sm font-semibold text-[#F8F3E7] hover:bg-[#07281A]"
                  >
                    Browse Products <ArrowRight className="h-4 w-4" />
                  </Link>
                </div>
              ) : (
                <div className="space-y-4">
                  {cart.items.map((item) => (
                    <div
                      key={item.id}
                      className="flex gap-3.5 rounded-xl border border-[#E5DFD2] bg-[#FCF9F2] p-3"
                    >
                      <Link
                        href={`/products/${item.productSlug}`}
                        onClick={closeCart}
                        className="relative h-20 w-20 shrink-0 overflow-hidden rounded-lg bg-[#F8F3E7]"
                      >
                        <Image
                          src={item.imageUrl}
                          alt={item.productName}
                          fill
                          className="object-cover"
                        />
                      </Link>
                      <div className="flex flex-1 flex-col">
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <Link
                              href={`/products/${item.productSlug}`}
                              onClick={closeCart}
                              className="font-editorial text-sm font-semibold text-[#202B23] hover:text-[#0B3825]"
                            >
                              {item.productName}
                            </Link>
                            <p className="text-xs text-[#68736B]">
                              {item.variantLabel.replace(" (Demo)", "")}
                            </p>
                          </div>
                          <button
                            type="button"
                            aria-label={`Remove ${item.productName}`}
                            onClick={() => removeItem.mutate(item.id)}
                            className="text-[#68736B] transition hover:text-[#801D35]"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>

                        <div className="mt-auto flex items-center justify-between pt-2">
                          <div className="inline-flex items-center rounded-lg border border-[#E5DFD2] bg-white">
                            <button
                              type="button"
                              aria-label="Decrease quantity"
                              onClick={() =>
                                updateQty.mutate({ itemId: item.id, quantity: item.quantity - 1 })
                              }
                              className="px-2 py-1 text-[#202B23] hover:bg-[#F8F3E7]"
                            >
                              <Minus className="h-3.5 w-3.5" />
                            </button>
                            <span className="min-w-[28px] text-center text-xs font-semibold">
                              {item.quantity}
                            </span>
                            <button
                              type="button"
                              aria-label="Increase quantity"
                              disabled={item.quantity >= item.availableStock}
                              onClick={() =>
                                updateQty.mutate({ itemId: item.id, quantity: item.quantity + 1 })
                              }
                              className="px-2 py-1 text-[#202B23] hover:bg-[#F8F3E7] disabled:opacity-40"
                            >
                              <Plus className="h-3.5 w-3.5" />
                            </button>
                          </div>
                          <span className="text-sm font-bold text-[#0B3825]">
                            {formatInr(item.lineTotal)}
                          </span>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {cart && cart.items.length > 0 && (
              <div className="border-t border-[#E5DFD2] bg-[#FCF9F2] px-6 py-4">
                <div className="space-y-1.5 text-sm">
                  <div className="flex justify-between text-[#68736B]">
                    <span>Subtotal</span>
                    <span>{formatInr(cart.subtotal)}</span>
                  </div>
                  {cart.discountAmount > 0 && (
                    <div className="flex justify-between text-[#71843C]">
                      <span>Discount ({cart.appliedCouponCode})</span>
                      <span>-{formatInr(cart.discountAmount)}</span>
                    </div>
                  )}
                  <div className="flex justify-between text-[#68736B]">
                    <span>Estimated Shipping</span>
                    <span>{cart.shippingEstimate === 0 ? "Free" : formatInr(cart.shippingEstimate)}</span>
                  </div>
                  <div className="flex justify-between border-t border-[#E5DFD2] pt-2 text-base font-bold text-[#0B3825]">
                    <span>Estimated Total</span>
                    <span>{formatInr(cart.totalAmount)}</span>
                  </div>
                </div>

                <div className="mt-4 grid grid-cols-2 gap-3">
                  <Link
                    href="/cart"
                    onClick={closeCart}
                    className="inline-flex items-center justify-center rounded-lg border border-[#0B3825] px-4 py-2.5 text-sm font-semibold text-[#0B3825] transition hover:bg-[#0B3825]/5"
                  >
                    View Cart
                  </Link>
                  <Link
                    href="/checkout"
                    onClick={closeCart}
                    className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-[#0B3825] px-4 py-2.5 text-sm font-semibold text-[#F8F3E7] transition hover:bg-[#07281A]"
                  >
                    Checkout <ArrowRight className="h-4 w-4" />
                  </Link>
                </div>
              </div>
            )}
          </motion.aside>
        </div>
      )}
    </AnimatePresence>
  );
}
