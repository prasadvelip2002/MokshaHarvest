"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  ChevronRight,
  FileText,
  Package,
  RefreshCw,
  Search,
  ShoppingBag,
  SlidersHorizontal,
  Truck,
  XCircle,
} from "lucide-react";
import { storefrontApi } from "@/services/storefrontService";
import { useAuthStore } from "@/stores/useAuthStore";
import { useCartActions } from "@/hooks/useCartWishlist";
import { useCartUiStore } from "@/stores/useCartUiStore";
import { formatInr } from "@/lib/utils";
import type { OrderSummary } from "@/types";

type StatusFilter =
  | "All"
  | "PendingPayment"
  | "Confirmed"
  | "Processing"
  | "Shipped"
  | "Delivered"
  | "Cancelled";

const STATUS_FILTERS: { key: StatusFilter; label: string }[] = [
  { key: "All", label: "All Orders" },
  { key: "PendingPayment", label: "Pending Payment" },
  { key: "Confirmed", label: "Confirmed" },
  { key: "Processing", label: "Processing & Packed" },
  { key: "Shipped", label: "Shipped / Out for Delivery" },
  { key: "Delivered", label: "Delivered" },
  { key: "Cancelled", label: "Cancelled / Returned" },
];

function formatLabel(raw: string): string {
  return raw.replace(/([a-z])([A-Z])/g, "$1 $2");
}

function getStatusDotColor(status: string): string {
  switch (status) {
    case "Delivered":
      return "bg-[#1B5E20]";
    case "Shipped":
    case "OutForDelivery":
      return "bg-[#0B3825]";
    case "Confirmed":
    case "Processing":
    case "Packed":
      return "bg-[#71843C]";
    case "Cancelled":
    case "Returned":
    case "ReturnRequested":
      return "bg-[#801D35]";
    default:
      return "bg-[#C89B3C]";
  }
}

function matchesStatusFilter(order: OrderSummary, filter: StatusFilter): boolean {
  if (filter === "All") return true;
  if (filter === "Processing") {
    return order.orderStatus === "Processing" || order.orderStatus === "Packed";
  }
  if (filter === "Shipped") {
    return order.orderStatus === "Shipped" || order.orderStatus === "OutForDelivery";
  }
  if (filter === "Cancelled") {
    return (
      order.orderStatus === "Cancelled" ||
      order.orderStatus === "Returned" ||
      order.orderStatus === "ReturnRequested"
    );
  }
  return order.orderStatus === filter;
}

export default function MyOrdersPage() {
  const qc = useQueryClient();
  const { session, isHydrated } = useAuthStore();
  const { addToCart } = useCartActions();
  const { pushToast } = useCartUiStore();

  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("All");
  const [cancellingId, setCancellingId] = useState<string | null>(null);

  const { data: orders, isLoading } = useQuery({
    queryKey: ["my-orders"],
    queryFn: () => storefrontApi.getMyOrders(),
    enabled: Boolean(session),
  });

  const filteredOrders = useMemo(() => {
    const list = orders ?? [];
    const term = searchQuery.trim().toLowerCase();
    return list.filter((order) => {
      if (!matchesStatusFilter(order, statusFilter)) return false;
      if (!term) return true;
      const numMatch = order.orderNumber.toLowerCase().includes(term);
      const itemMatch =
        order.items?.some((i) => i.productName.toLowerCase().includes(term)) ?? false;
      return numMatch || itemMatch;
    });
  }, [orders, searchQuery, statusFilter]);

  const handleCancel = async (order: OrderSummary) => {
    setCancellingId(order.id);
    try {
      await storefrontApi.cancelOrder(order.id, "Cancelled by customer from My Orders page");
      pushToast("Order cancelled", `${order.orderNumber} has been cancelled.`);
      await qc.invalidateQueries({ queryKey: ["my-orders"] });
    } catch (err) {
      pushToast("Cannot cancel order", (err as Error).message, "error");
    } finally {
      setCancellingId(null);
    }
  };

  const handleBuyAgain = async (order: OrderSummary) => {
    const items = order.items ?? [];
    if (items.length === 0) return;
    try {
      for (const item of items) {
        await addToCart.mutateAsync({
          variantId: item.productVariantId,
          quantity: item.quantity,
          silentOpen: true,
        });
      }
      pushToast("Added to cart", `${items.length} product(s) from ${order.orderNumber} added to your basket.`);
    } catch (err) {
      pushToast("Could not add items", (err as Error).message, "error");
    }
  };

  if (!isHydrated) {
    return (
      <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="h-64 animate-pulse rounded-2xl bg-[#E5DFD2]/60" />
      </div>
    );
  }

  if (!session) {
    return (
      <div className="mx-auto max-w-lg px-4 py-16 text-center">
        <div className="rounded-2xl border border-[#E5DFD2] bg-[#FCF9F2] p-8 shadow-sm sm:p-10">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-[#0B3825]/10 text-[#0B3825]">
            <Package className="h-6 w-6" />
          </div>
          <h1 className="font-editorial mt-4 text-3xl font-bold text-[#0B3825]">My Orders</h1>
          <p className="mt-2 text-sm text-[#68736B]">
            Sign in to view all orders you&apos;ve placed, download invoices, reorder favourites,
            and track shipments.
          </p>
          <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:justify-center">
            <Link
              href="/login"
              className="rounded-xl bg-[#0B3825] px-6 py-3 text-sm font-semibold text-[#F8F3E7] hover:bg-[#07281A]"
            >
              Sign In to View Orders
            </Link>
            <Link
              href="/track-order"
              className="rounded-xl border border-[#0B3825] bg-white px-6 py-3 text-sm font-semibold text-[#0B3825] hover:bg-[#0B3825]/5"
            >
              Track Guest Order
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8 lg:py-10">
      {/* Breadcrumb */}
      <nav aria-label="Breadcrumb" className="mb-5 flex items-center gap-1.5 text-xs text-[#68736B]">
        <Link href="/" className="hover:text-[#0B3825]">
          Home
        </Link>
        <ChevronRight className="h-3.5 w-3.5" />
        <Link href="/account" className="hover:text-[#0B3825]">
          My Account
        </Link>
        <ChevronRight className="h-3.5 w-3.5" />
        <span className="font-semibold text-[#0B3825]">My Orders</span>
      </nav>

      <div className="grid gap-6 lg:grid-cols-12">
        {/* Left Filters Sidebar (Desktop — Flipkart style) */}
        <aside className="hidden lg:col-span-3 lg:block">
          <div className="sticky top-28 rounded-2xl border border-[#E5DFD2] bg-[#FCF9F2] p-5">
            <div className="flex items-center gap-2 border-b border-[#E5DFD2] pb-3">
              <SlidersHorizontal className="h-4 w-4 text-[#0B3825]" />
              <h2 className="font-editorial text-lg font-bold text-[#0B3825]">Filters</h2>
            </div>

            <div className="mt-4">
              <div className="text-[11px] font-bold uppercase tracking-[0.14em] text-[#71843C]">
                Order Status
              </div>
              <div className="mt-3 space-y-2">
                {STATUS_FILTERS.map((f) => {
                  const active = statusFilter === f.key;
                  const count = (orders ?? []).filter((o) => matchesStatusFilter(o, f.key)).length;
                  return (
                    <button
                      key={f.key}
                      type="button"
                      onClick={() => setStatusFilter(f.key)}
                      className={`flex w-full items-center justify-between rounded-xl px-3 py-2 text-left text-xs font-medium transition ${
                        active
                          ? "bg-[#0B3825] text-[#F8F3E7]"
                          : "text-[#202B23] hover:bg-[#E5DFD2]/50"
                      }`}
                    >
                      <span>{f.label}</span>
                      <span
                        className={`rounded-full px-1.5 py-0.5 text-[10px] font-bold ${
                          active ? "bg-[#C89B3C] text-[#0B3825]" : "bg-[#E5DFD2] text-[#593822]"
                        }`}
                      >
                        {count}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </aside>

        {/* Main Orders Column */}
        <div className="lg:col-span-9">
          <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
            <div>
              <h1 className="font-editorial text-3xl font-bold text-[#0B3825]">My Orders</h1>
              <p className="mt-0.5 text-xs text-[#68736B]">
                {orders
                  ? `Showing ${filteredOrders.length} of ${orders.length} order(s)`
                  : "Loading your order history..."}
              </p>
            </div>
            <Link
              href="/shop"
              className="inline-flex items-center gap-1.5 self-start text-xs font-semibold text-[#0B3825] hover:underline sm:self-auto"
            >
              <ShoppingBag className="h-3.5 w-3.5" /> Continue Shopping
            </Link>
          </div>

          {/* Search Bar */}
          <div className="mt-4 flex items-center gap-2 rounded-xl border border-[#E5DFD2] bg-white px-3.5 py-2 shadow-xs focus-within:border-[#0B3825]">
            <Search className="h-4 w-4 shrink-0 text-[#68736B]" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search your orders by order ID or product name..."
              className="w-full bg-transparent text-sm text-[#202B23] outline-none placeholder:text-[#68736B]"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery("")}
                className="text-xs font-semibold text-[#68736B] hover:text-[#0B3825]"
              >
                Clear
              </button>
            )}
          </div>

          {/* Mobile Status Filter Chips */}
          <div className="mt-3 flex gap-2 overflow-x-auto pb-1 lg:hidden">
            {STATUS_FILTERS.map((f) => {
              const active = statusFilter === f.key;
              return (
                <button
                  key={f.key}
                  type="button"
                  onClick={() => setStatusFilter(f.key)}
                  className={`shrink-0 rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
                    active
                      ? "bg-[#0B3825] text-[#F8F3E7]"
                      : "border border-[#E5DFD2] bg-[#FCF9F2] text-[#202B23]"
                  }`}
                >
                  {f.label}
                </button>
              );
            })}
          </div>

          {/* Order Cards List */}
          <div className="mt-5 space-y-4">
            {isLoading ? (
              [1, 2, 3].map((n) => (
                <div key={n} className="h-36 animate-pulse rounded-2xl bg-[#E5DFD2]/60" />
              ))
            ) : filteredOrders.length === 0 ? (
              <div className="rounded-2xl border border-[#E5DFD2] bg-[#FCF9F2] p-10 text-center">
                <Package className="mx-auto h-10 w-10 text-[#C89B3C]" />
                <h2 className="font-editorial mt-3 text-xl font-bold text-[#0B3825]">
                  {orders && orders.length > 0 ? "No matching orders found" : "You haven't ordered yet"}
                </h2>
                <p className="mt-1.5 text-sm text-[#68736B]">
                  {orders && orders.length > 0
                    ? "Try clearing your search or switching the order status filter."
                    : "Explore homemade pickles, traditional Karnataka chutney powders, and 15-grain ragi malt."}
                </p>
                {orders && orders.length > 0 ? (
                  <button
                    type="button"
                    onClick={() => {
                      setSearchQuery("");
                      setStatusFilter("All");
                    }}
                    className="mt-5 rounded-xl bg-[#0B3825] px-5 py-2.5 text-xs font-semibold text-[#F8F3E7]"
                  >
                    Show All Orders
                  </button>
                ) : (
                  <Link
                    href="/shop"
                    className="mt-5 inline-block rounded-xl bg-[#0B3825] px-6 py-2.5 text-sm font-semibold text-[#F8F3E7]"
                  >
                    Start Shopping
                  </Link>
                )}
              </div>
            ) : (
              filteredOrders.map((order) => {
                const items = order.items ?? [];
                const previewItems = items.slice(0, 3);
                const extraCount = Math.max(0, items.length - previewItems.length);
                const canCancel =
                  order.orderStatus === "PendingPayment" || order.orderStatus === "Confirmed";
                const formattedDate = new Date(order.createdAtUtc).toLocaleDateString("en-IN", {
                  day: "2-digit",
                  month: "short",
                  year: "numeric",
                });

                return (
                  <article
                    key={order.id}
                    className="overflow-hidden rounded-2xl border border-[#E5DFD2] bg-white shadow-xs transition hover:border-[#C89B3C] hover:shadow-md"
                  >
                    {/* Card Top Strip */}
                    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E5DFD2] bg-[#FCF9F2] px-4 py-2.5 text-xs sm:px-5">
                      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[#68736B]">
                        <span>
                          Order{" "}
                          <Link
                            href={`/orders/${order.id}?orderNumber=${encodeURIComponent(order.orderNumber)}`}
                            className="font-bold text-[#0B3825] hover:underline"
                          >
                            {order.orderNumber}
                          </Link>
                        </span>
                        <span>Placed on {formattedDate}</span>
                        <span>
                          {formatLabel(order.paymentMethod)} •{" "}
                          <strong className="text-[#593822]">
                            {formatLabel(order.paymentStatus)}
                          </strong>
                        </span>
                      </div>
                      <div className="text-sm font-bold text-[#0B3825]">
                        {formatInr(order.totalAmount)}
                      </div>
                    </div>

                    {/* Card Body — Flipkart-style product thumbnails + status */}
                    <div className="flex flex-col justify-between gap-4 p-4 sm:flex-row sm:items-center sm:p-5">
                      <Link
                        href={`/orders/${order.id}?orderNumber=${encodeURIComponent(order.orderNumber)}`}
                        className="flex min-w-0 flex-1 items-start gap-3.5"
                      >
                        {/* Thumbnail stack */}
                        <div className="flex shrink-0 -space-x-3">
                          {previewItems.length > 0 ? (
                            previewItems.map((item, idx) => (
                              <div
                                key={`${item.productVariantId}-${idx}`}
                                className="relative h-16 w-16 overflow-hidden rounded-xl border-2 border-white bg-[#F8F3E7] shadow-xs"
                              >
                                <Image
                                  src={item.imageUrl || "/images/brand/moksha-logo.jpg"}
                                  alt={item.productName}
                                  fill
                                  sizes="64px"
                                  className="object-cover"
                                />
                              </div>
                            ))
                          ) : (
                            <div className="flex h-16 w-16 items-center justify-center rounded-xl border border-[#E5DFD2] bg-[#F8F3E7] text-[#0B3825]">
                              <Package className="h-6 w-6" />
                            </div>
                          )}
                          {extraCount > 0 && (
                            <div className="flex h-16 w-12 items-center justify-center rounded-xl border-2 border-white bg-[#0B3825] text-xs font-bold text-[#F8F3E7]">
                              +{extraCount}
                            </div>
                          )}
                        </div>

                        {/* Item Names Summary */}
                        <div className="min-w-0 flex-1">
                          {previewItems.length > 0 ? (
                            <div className="space-y-0.5">
                              {previewItems.map((item, idx) => (
                                <div
                                  key={`${item.productVariantId}-name-${idx}`}
                                  className="truncate text-sm font-semibold text-[#202B23]"
                                >
                                  {item.productName}{" "}
                                  <span className="text-xs font-normal text-[#68736B]">
                                    ({item.variantLabel.replace(" (Demo)", "")}) × {item.quantity}
                                  </span>
                                </div>
                              ))}
                              {extraCount > 0 && (
                                <div className="text-xs text-[#68736B]">
                                  +{extraCount} more product(s)
                                </div>
                              )}
                            </div>
                          ) : (
                            <div className="text-sm font-semibold text-[#202B23]">
                              {order.itemCount} item(s)
                            </div>
                          )}
                          <div className="mt-1.5 text-[11px] font-semibold text-[#0B3825]">
                            Click to view full order details →
                          </div>
                        </div>
                      </Link>

                      {/* Status Column */}
                      <div className="shrink-0 sm:w-52 sm:text-right">
                        <div className="inline-flex items-center gap-2 text-sm font-bold text-[#202B23]">
                          <span
                            className={`h-2.5 w-2.5 rounded-full ${getStatusDotColor(order.orderStatus)}`}
                          />
                          <span>{formatLabel(order.orderStatus)}</span>
                        </div>
                        <div className="mt-0.5 text-xs text-[#68736B]">
                          {order.orderStatus === "PendingPayment"
                            ? "Awaiting online payment verification"
                            : order.orderStatus === "Delivered"
                            ? `Delivered • ${formattedDate}`
                            : order.orderStatus === "Cancelled"
                            ? "This order was cancelled"
                            : `Updated on ${formattedDate}`}
                        </div>
                      </div>
                    </div>

                    {/* Card Action Bar */}
                    <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#E5DFD2] bg-[#FCF9F2]/60 px-4 py-2.5 sm:px-5">
                      <div className="flex flex-wrap gap-2">
                        <Link
                          href={`/orders/${order.id}?orderNumber=${encodeURIComponent(order.orderNumber)}`}
                          className="inline-flex items-center gap-1 rounded-lg bg-[#0B3825] px-3 py-1.5 text-xs font-semibold text-[#F8F3E7] hover:bg-[#07281A]"
                        >
                          View Details
                        </Link>
                        <Link
                          href={`/track-order?orderNumber=${encodeURIComponent(order.orderNumber)}`}
                          className="inline-flex items-center gap-1 rounded-lg border border-[#0B3825] bg-white px-3 py-1.5 text-xs font-semibold text-[#0B3825] hover:bg-[#0B3825]/5"
                        >
                          <Truck className="h-3.5 w-3.5" /> Track
                        </Link>
                        <Link
                          href={`/orders/${order.id}/invoice?orderNumber=${encodeURIComponent(order.orderNumber)}`}
                          className="inline-flex items-center gap-1 rounded-lg border border-[#E5DFD2] bg-white px-3 py-1.5 text-xs font-semibold text-[#202B23] hover:border-[#0B3825]"
                        >
                          <FileText className="h-3.5 w-3.5" /> Invoice
                        </Link>
                        {items.length > 0 && (
                          <button
                            type="button"
                            onClick={() => handleBuyAgain(order)}
                            className="inline-flex items-center gap-1 rounded-lg border border-[#C89B3C] bg-white px-3 py-1.5 text-xs font-semibold text-[#593822] hover:bg-[#F8F3E7]"
                          >
                            <RefreshCw className="h-3.5 w-3.5" /> Buy Again
                          </button>
                        )}
                      </div>

                      {canCancel && (
                        <button
                          type="button"
                          disabled={cancellingId === order.id}
                          onClick={() => handleCancel(order)}
                          className="inline-flex items-center gap-1 rounded-lg border border-[#801D35]/40 bg-white px-3 py-1.5 text-xs font-semibold text-[#801D35] hover:bg-[#FDF2F4] disabled:opacity-60"
                        >
                          <XCircle className="h-3.5 w-3.5" />
                          {cancellingId === order.id ? "Cancelling..." : "Cancel"}
                        </button>
                      )}
                    </div>
                  </article>
                );
              })
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
