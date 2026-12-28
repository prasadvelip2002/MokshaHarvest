"use client";

import React, { Suspense, use, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  ArrowLeft,
  CheckCircle2,
  Clock,
  FileText,
  MapPin,
  MessageCircle,
  Package,
  Truck,
  XCircle,
} from "lucide-react";
import { storefrontApi } from "@/services/storefrontService";
import { useAuthStore } from "@/stores/useAuthStore";
import { useCartUiStore } from "@/stores/useCartUiStore";
import { buildWhatsAppLink, formatInr, formatPackagingLabel } from "@/lib/utils";

function formatLabel(raw: string): string {
  return raw.replace(/([a-z])([A-Z])/g, "$1 $2");
}

function OrderDetailsInner({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const searchParams = useSearchParams();
  const orderNumber = searchParams.get("orderNumber") ?? undefined;
  const qc = useQueryClient();
  const { session } = useAuthStore();
  const { pushToast } = useCartUiStore();
  const [cancelling, setCancelling] = useState(false);

  const { data: order, isLoading, error } = useQuery({
    queryKey: ["order-detail", id, orderNumber],
    queryFn: () => storefrontApi.getOrderDetail(id, orderNumber),
    retry: false,
  });

  if (isLoading) {
    return (
      <div className="mx-auto max-w-4xl px-4 py-16 text-center text-sm text-[#68736B]">
        Loading order details...
      </div>
    );
  }

  if (error || !order) {
    return (
      <div className="mx-auto max-w-xl px-4 py-16 text-center">
        <h1 className="font-editorial text-2xl font-bold text-[#0B3825]">Unable to load order</h1>
        <p className="mt-2 text-sm text-[#68736B]">
          {(error as Error)?.message || "Please sign in or verify your order number."}
        </p>
        <div className="mt-6 flex justify-center gap-3">
          <Link
            href="/account"
            className="rounded-xl bg-[#0B3825] px-5 py-2.5 text-sm font-semibold text-[#F8F3E7]"
          >
            My Orders
          </Link>
          <Link
            href="/track-order"
            className="rounded-xl border border-[#0B3825] px-5 py-2.5 text-sm font-semibold text-[#0B3825]"
          >
            Track Order
          </Link>
        </div>
      </div>
    );
  }

  const canCancel =
    Boolean(session) &&
    (order.orderStatus === "PendingPayment" || order.orderStatus === "Confirmed");

  const handleCancel = async () => {
    setCancelling(true);
    try {
      await storefrontApi.cancelOrder(order.id, "Cancelled by customer from order details page");
      pushToast("Order cancelled", `Order ${order.orderNumber} has been cancelled.`);
      await qc.invalidateQueries({ queryKey: ["order-detail", id, orderNumber] });
      await qc.invalidateQueries({ queryKey: ["my-orders"] });
    } catch (err) {
      pushToast("Cannot cancel order", (err as Error).message, "error");
    } finally {
      setCancelling(false);
    }
  };

  return (
    <div className="mx-auto max-w-5xl px-4 py-10 sm:px-6 lg:px-8">
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <Link
          href={session ? "/account" : "/track-order"}
          className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#0B3825] hover:underline"
        >
          <ArrowLeft className="h-4 w-4" />
          {session ? "Back to My Orders" : "Back to Track Order"}
        </Link>

        <div className="flex flex-wrap gap-2">
          <Link
            href={`/track-order?orderNumber=${encodeURIComponent(order.orderNumber)}`}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#0B3825] bg-white px-4 py-2 text-xs font-semibold text-[#0B3825] hover:bg-[#0B3825]/5"
          >
            <Package className="h-3.5 w-3.5" /> Track
          </Link>
          <Link
            href={`/orders/${order.id}/invoice?orderNumber=${encodeURIComponent(order.orderNumber)}`}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#0B3825] px-4 py-2 text-xs font-semibold text-[#F8F3E7] hover:bg-[#07281A]"
          >
            <FileText className="h-3.5 w-3.5" /> View Invoice
          </Link>
          {canCancel && (
            <button
              type="button"
              disabled={cancelling}
              onClick={handleCancel}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#801D35]/40 bg-white px-4 py-2 text-xs font-semibold text-[#801D35] hover:bg-[#FDF2F4] disabled:opacity-60"
            >
              <XCircle className="h-3.5 w-3.5" /> {cancelling ? "Cancelling..." : "Cancel Order"}
            </button>
          )}
        </div>
      </div>

      {/* Header Card */}
      <div className="rounded-2xl border border-[#E5DFD2] bg-[#FCF9F2] p-6 sm:p-8">
        <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[#E5DFD2] pb-5">
          <div>
            <span className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#71843C]">
              Order Details
            </span>
            <h1 className="font-editorial mt-1 text-2xl font-bold text-[#0B3825] sm:text-3xl">
              {order.orderNumber}
            </h1>
            <p className="mt-1 text-xs text-[#68736B]">
              Placed on{" "}
              {new Date(order.createdAtUtc).toLocaleString("en-IN", {
                day: "2-digit",
                month: "short",
                year: "numeric",
                hour: "2-digit",
                minute: "2-digit",
              })}{" "}
              • {order.items.reduce((sum, i) => sum + i.quantity, 0)} item(s)
            </p>
          </div>

          <div className="flex flex-wrap gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-[#0B3825] px-3.5 py-1 text-xs font-semibold text-[#F8F3E7]">
              {order.orderStatus === "PendingPayment" ? (
                <Clock className="h-3.5 w-3.5 text-[#C89B3C]" />
              ) : (
                <CheckCircle2 className="h-3.5 w-3.5 text-[#C89B3C]" />
              )}
              Order: {formatLabel(order.orderStatus)}
            </span>
            <span className="rounded-full border border-[#C89B3C] bg-white px-3.5 py-1 text-xs font-semibold text-[#593822]">
              Payment: {formatLabel(order.paymentMethod)} ({formatLabel(order.paymentStatus)})
            </span>
          </div>
        </div>

        {order.paymentStatus === "Pending" && order.paymentMethod === "Razorpay" && (
          <div className="mt-5 rounded-xl border border-[#C89B3C]/50 bg-[#F8F3E7] p-4 text-xs leading-relaxed text-[#593822]">
            <strong>Payment Pending Verification:</strong> Online Razorpay keys are not configured
            on this local server yet, so online payment was not captured automatically. For local
            testing, you can use Cash on Delivery — or configure Razorpay merchant keys for live
            payments.
          </div>
        )}

        {/* Items Ordered */}
        <div className="mt-6">
          <h2 className="font-editorial text-lg font-bold text-[#0B3825]">Items Ordered</h2>
          <div className="mt-3 divide-y divide-[#E5DFD2] rounded-xl border border-[#E5DFD2] bg-white">
            {order.items.map((item) => (
              <div
                key={item.id}
                className="flex flex-col justify-between gap-2 p-4 text-sm sm:flex-row sm:items-center"
              >
                <div>
                  <div className="font-semibold text-[#0B3825]">{item.productName}</div>
                  <div className="mt-0.5 text-xs text-[#68736B]">
                    {item.variantLabel.replace(" (Demo)", "")} •{" "}
                    {formatPackagingLabel(item.packagingType)} • SKU: {item.sku}
                  </div>
                  <div className="mt-0.5 text-[11px] text-[#68736B]">
                    Qty: {item.quantity} × {formatInr(item.unitPrice)} • GST {item.taxRatePercent.toFixed(1)}% (incl.{" "}
                    {formatInr(item.taxAmount)})
                  </div>
                </div>
                <div className="text-base font-bold text-[#0B3825]">
                  {formatInr(item.lineTotalAmount)}
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Summary & Shipping Address */}
        <div className="mt-6 grid gap-6 md:grid-cols-2">
          <div className="rounded-xl border border-[#E5DFD2] bg-white p-5">
            <div className="flex items-center gap-2 text-sm font-bold text-[#0B3825]">
              <MapPin className="h-4 w-4 text-[#71843C]" /> Shipping Address
            </div>
            <p className="mt-2.5 text-xs leading-relaxed text-[#202B23]">
              <strong>{order.shippingAddress.fullName}</strong>
              <br />
              {order.shippingAddress.addressLine1}
              {order.shippingAddress.addressLine2 ? `, ${order.shippingAddress.addressLine2}` : ""}
              {order.shippingAddress.landmark ? ` (Near ${order.shippingAddress.landmark})` : ""}
              <br />
              {order.shippingAddress.city}, {order.shippingAddress.district},{" "}
              {order.shippingAddress.state} - {order.shippingAddress.pinCode}
              <br />
              Mobile: {order.shippingAddress.mobileNumber}
              <br />
              Email: {order.shippingAddress.email}
            </p>
            {order.customerNotes && (
              <p className="mt-3 border-t border-[#E5DFD2] pt-2.5 text-xs text-[#68736B]">
                <strong>Note:</strong> {order.customerNotes}
              </p>
            )}
          </div>

          <div className="rounded-xl border border-[#E5DFD2] bg-white p-5 text-sm">
            <h3 className="font-bold text-[#0B3825]">Payment Summary</h3>
            <dl className="mt-3 space-y-2 text-xs">
              <div className="flex justify-between text-[#68736B]">
                <dt>Subtotal</dt>
                <dd>{formatInr(order.subtotalAmount)}</dd>
              </div>
              {order.discountAmount > 0 && (
                <div className="flex justify-between text-[#71843C]">
                  <dt>Discount{order.couponCode ? ` (${order.couponCode})` : ""}</dt>
                  <dd>-{formatInr(order.discountAmount)}</dd>
                </div>
              )}
              <div className="flex justify-between text-[#68736B]">
                <dt>Shipping</dt>
                <dd>{order.shippingAmount === 0 ? "Free" : formatInr(order.shippingAmount)}</dd>
              </div>
              <div className="flex justify-between text-[#68736B]">
                <dt>Included GST</dt>
                <dd>{formatInr(order.taxAmount)}</dd>
              </div>
              <div className="flex justify-between border-t border-[#E5DFD2] pt-2.5 text-base font-bold text-[#0B3825]">
                <dt>{order.paymentStatus === "Paid" ? "Total Paid" : "Total Payable"}</dt>
                <dd>{formatInr(order.totalAmount)}</dd>
              </div>
            </dl>
          </div>
        </div>

        {/* Shipment Tracking */}
        {order.shipment && (
          <div className="mt-6 flex flex-wrap items-center justify-between gap-4 rounded-xl border border-[#E5DFD2] bg-white p-4 text-sm">
            <div className="flex items-center gap-3">
              <Truck className="h-5 w-5 text-[#0B3825]" />
              <div>
                <div className="font-semibold text-[#0B3825]">
                  Courier: {order.shipment.courierName}
                </div>
                <div className="text-xs text-[#68736B]">
                  Tracking #: {order.shipment.trackingNumber}
                </div>
              </div>
            </div>
            {order.shipment.trackingUrl && (
              <a
                href={order.shipment.trackingUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="text-xs font-semibold text-[#0B3825] underline"
              >
                Open Courier Tracking →
              </a>
            )}
          </div>
        )}

        {/* Status Timeline */}
        <div className="mt-6">
          <h2 className="font-editorial text-lg font-bold text-[#0B3825]">Order Timeline</h2>
          <div className="mt-3 space-y-3 rounded-xl border border-[#E5DFD2] bg-white p-5">
            {order.statusHistory.map((h, idx) => (
              <div key={idx} className="flex items-start gap-3 text-sm">
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#71843C]" />
                <div>
                  <div className="font-semibold text-[#202B23]">{formatLabel(h.toStatus)}</div>
                  {h.notes && <div className="text-xs text-[#68736B]">{h.notes}</div>}
                  <div className="text-[11px] text-[#68736B]">
                    {new Date(h.createdAtUtc).toLocaleString("en-IN")}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Support Footer */}
        <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-[#E5DFD2] pt-4 text-xs text-[#68736B]">
          <span>Questions about this order? Reach us directly.</span>
          <a
            href={buildWhatsAppLink(
              `Hello Moksha Harvest! I need help with Order #${order.orderNumber}.`
            )}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 font-semibold text-[#0B3825] underline"
          >
            <MessageCircle className="h-3.5 w-3.5" /> WhatsApp Support
          </a>
        </div>
      </div>
    </div>
  );
}

export default function OrderDetailsPage({ params }: { params: Promise<{ id: string }> }) {
  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-4xl px-4 py-16 text-center text-sm text-[#68736B]">
          Loading order details...
        </div>
      }
    >
      <OrderDetailsInner params={params} />
    </Suspense>
  );
}
