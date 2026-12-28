"use client";

import React, { Suspense, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { CheckCircle2, FileText, Package, Search, Truck } from "lucide-react";
import { storefrontApi } from "@/services/storefrontService";
import { buildWhatsAppLink, formatInr } from "@/lib/utils";

function formatLabel(raw: string): string {
  return raw.replace(/([a-z])([A-Z])/g, "$1 $2");
}

function TrackOrderInner() {
  const searchParams = useSearchParams();
  const initialParam = searchParams.get("orderNumber") ?? "";
  const [orderNumber, setOrderNumber] = useState(initialParam);
  const [contact, setContact] = useState("");
  const [submittedQuery, setSubmittedQuery] = useState<{ num: string; contact?: string } | null>(
    null
  );

  const { data: order, error, isFetching } = useQuery({
    queryKey: ["track-order", submittedQuery?.num, submittedQuery?.contact],
    queryFn: () => storefrontApi.trackOrder(submittedQuery!.num, submittedQuery?.contact),
    enabled: Boolean(submittedQuery?.num && submittedQuery?.contact),
    retry: false,
  });

  return (
    <div className="mx-auto max-w-4xl px-4 py-12 sm:px-6">
      <div className="rounded-2xl border border-[#E5DFD2] bg-[#FCF9F2] p-6 sm:p-8">
        <span className="text-xs font-semibold uppercase tracking-[0.18em] text-[#71843C]">
          Real-Time Shipment Status
        </span>
        <h1 className="font-editorial mt-1 text-3xl font-bold text-[#0B3825]">Track Your Order</h1>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (!orderNumber.trim() || !contact.trim()) return;
            setSubmittedQuery({ num: orderNumber.trim(), contact: contact.trim() });
          }}
          className="mt-6 grid gap-3 sm:grid-cols-12"
        >
          <input
            type="text"
            required
            placeholder="Order Number (e.g. MH-20261210-123456)"
            value={orderNumber}
            onChange={(e) => setOrderNumber(e.target.value)}
            className="rounded-xl border border-[#E5DFD2] bg-white px-4 py-3 text-sm sm:col-span-5"
          />
          <input
            type="text"
            required
            placeholder="Email or 10-digit phone number"
            value={contact}
            onChange={(e) => setContact(e.target.value)}
            className="rounded-xl border border-[#E5DFD2] bg-white px-4 py-3 text-sm sm:col-span-4"
          />
          <button
            type="submit"
            disabled={isFetching}
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#0B3825] px-5 py-3 text-sm font-semibold text-[#F8F3E7] sm:col-span-3"
          >
            <Search className="h-4 w-4" />
            {isFetching ? "Searching..." : "Track"}
          </button>
        </form>

        {error && (
          <div className="mt-5 rounded-xl border border-[#801D35]/30 bg-[#FDF2F4] p-4 text-sm text-[#801D35]">
            {(error as Error).message}
          </div>
        )}

        {order && (
          <div className="mt-8 space-y-6 border-t border-[#E5DFD2] pt-6">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <div className="text-xs text-[#68736B]">Order Number</div>
                <div className="font-editorial text-2xl font-bold text-[#0B3825]">{order.orderNumber}</div>
              </div>
              <div className="flex flex-wrap gap-2">
                <span className="rounded-full bg-[#0B3825] px-3.5 py-1 text-xs font-semibold text-[#F8F3E7]">
                  Order: {formatLabel(order.orderStatus)}
                </span>
                <span className="rounded-full border border-[#C89B3C] px-3.5 py-1 text-xs font-semibold text-[#593822]">
                  Payment: {formatLabel(order.paymentStatus)}
                </span>
              </div>
            </div>

            {order.paymentStatus === "Pending" && order.paymentMethod === "Razorpay" && (
              <div className="rounded-xl border border-[#C89B3C]/50 bg-[#F8F3E7] p-4 text-xs leading-relaxed text-[#593822]">
                <strong>Awaiting online payment confirmation.</strong> If Razorpay merchant keys
                are not configured locally, online payments are not charged or verified
                automatically. If you completed a real payment externally, message us on WhatsApp
                with your Order Number so we can verify and confirm it.
              </div>
            )}

            {order.shipment && (
              <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-[#E5DFD2] bg-white p-4 text-sm">
                <div className="flex items-center gap-3">
                  <Truck className="h-5 w-5 text-[#0B3825]" />
                  <div>
                    <div className="font-semibold">
                      Courier: {order.shipment.courierName} • Tracking #: {order.shipment.trackingNumber}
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

            <div>
              <h2 className="font-editorial text-lg font-bold text-[#0B3825]">Status Timeline</h2>
              <div className="mt-3 space-y-3">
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

            <div className="rounded-xl border border-[#E5DFD2] bg-white p-4 text-sm">
              <div className="mb-2 flex items-center justify-between font-semibold">
                <span>Order Total</span>
                <span className="text-[#0B3825]">{formatInr(order.totalAmount)}</span>
              </div>
              <div className="flex flex-wrap items-center gap-4">
                <Link
                  href={`/orders/${order.id}?orderNumber=${encodeURIComponent(order.orderNumber)}`}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0B3825] underline"
                >
                  <Package className="h-3.5 w-3.5" /> View Order Details
                </Link>
                <Link
                  href={`/orders/${order.id}/invoice?orderNumber=${encodeURIComponent(order.orderNumber)}`}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0B3825] underline"
                >
                  <FileText className="h-3.5 w-3.5" /> View Invoice
                </Link>
                <a
                  href={buildWhatsAppLink(`Hello Moksha Harvest! I need support for Order #${order.orderNumber}.`)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0B3825] underline"
                >
                  <Package className="h-3.5 w-3.5" /> Need help with this order? Message us on WhatsApp
                </a>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

export default function TrackOrderPage() {
  return (
    <Suspense fallback={<div className="p-10 text-center text-sm">Loading order tracker...</div>}>
      <TrackOrderInner />
    </Suspense>
  );
}
