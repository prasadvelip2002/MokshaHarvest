"use client";

import React, { Suspense, use } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { ArrowLeft, Printer } from "lucide-react";
import { storefrontApi } from "@/services/storefrontService";
import { usePublicSettings } from "@/hooks/useCartWishlist";
import { formatInr } from "@/lib/utils";

function formatStatusLabel(raw: string): string {
  return raw.replace(/([a-z])([A-Z])/g, "$1 $2");
}

function OrderInvoiceInner({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const searchParams = useSearchParams();
  const orderNumber = searchParams.get("orderNumber") ?? undefined;

  const { data: order, isLoading, error } = useQuery({
    queryKey: ["order-invoice", id, orderNumber],
    queryFn: () => storefrontApi.getOrderDetail(id, orderNumber),
    retry: false,
  });

  const { data: settings } = usePublicSettings();

  if (isLoading) {
    return (
      <div className="mx-auto max-w-4xl px-4 py-16 text-center text-sm text-[#68736B]">
        Loading invoice...
      </div>
    );
  }

  if (error || !order) {
    return (
      <div className="mx-auto max-w-xl px-4 py-16 text-center">
        <h1 className="font-editorial text-2xl font-bold text-[#0B3825]">Unable to open invoice</h1>
        <p className="mt-2 text-sm text-[#68736B]">
          {(error as Error)?.message || "Please sign in or verify your order number to view this invoice."}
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

  const businessAddress = settings?.businessAddress?.trim() || "Configured in Admin Settings";
  const fssai = settings?.fssaiLicenseNumber?.trim() || "Configured in Admin Settings";
  const gstin = settings?.gstin?.trim() || "Configured in Admin Settings";

  return (
    <div className="mx-auto max-w-4xl px-4 py-8 sm:px-6 lg:py-10">
      <div className="no-print mb-5 flex flex-wrap items-center justify-between gap-3">
        <Link
          href={`/orders/${order.id}?orderNumber=${encodeURIComponent(order.orderNumber)}`}
          className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#0B3825] hover:underline"
        >
          <ArrowLeft className="h-4 w-4" /> Back to Order
        </Link>
        <button
          type="button"
          onClick={() => window.print()}
          className="inline-flex items-center gap-2 rounded-xl bg-[#0B3825] px-4 py-2 text-sm font-semibold text-[#F8F3E7] hover:bg-[#07281A]"
        >
          <Printer className="h-4 w-4" /> Print / Save PDF
        </button>
      </div>

      <article className="rounded-2xl border border-[#E5DFD2] bg-white p-6 shadow-sm sm:p-10">
        <header className="flex flex-col justify-between gap-6 border-b-2 border-[#0B3825] pb-6 sm:flex-row sm:items-start">
          <div>
            <h1 className="font-editorial text-2xl font-bold tracking-wide text-[#0B3825] sm:text-3xl">
              MOKSHA HARVEST
            </h1>
            <p className="mt-1 text-xs uppercase tracking-[0.16em] text-[#C89B3C]">
              Pure • Natural • Authentic
            </p>
            <p className="mt-3 text-xs leading-relaxed text-[#68736B]">
              Address: {businessAddress}
              <br />
              FSSAI: {fssai} • GSTIN: {gstin}
            </p>
          </div>

          <div className="text-sm sm:text-right">
            <div className="text-xs font-bold uppercase tracking-[0.16em] text-[#0B3825]">
              Tax Invoice
            </div>
            <div className="mt-1 font-semibold text-[#202B23]">{order.orderNumber}</div>
            <div className="mt-1 text-xs text-[#68736B]">
              Date: {new Date(order.createdAtUtc).toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" })}
            </div>
            <div className="mt-1 text-xs text-[#68736B]">
              Order Status: <strong className="text-[#0B3825]">{formatStatusLabel(order.orderStatus)}</strong>
            </div>
            <div className="mt-2 inline-flex rounded-full border border-[#C89B3C]/60 bg-[#FCF9F2] px-3 py-0.5 text-xs font-semibold text-[#593822]">
              {formatStatusLabel(order.paymentMethod)} • {formatStatusLabel(order.paymentStatus)}
            </div>
          </div>
        </header>

        <section className="mt-6 grid gap-6 text-sm sm:grid-cols-2">
          <div>
            <h2 className="text-xs font-bold uppercase tracking-[0.12em] text-[#71843C]">
              Shipping Address
            </h2>
            <p className="mt-2 leading-relaxed text-[#202B23]">
              <strong>{order.shippingAddress.fullName}</strong>
              <br />
              {order.shippingAddress.addressLine1}
              {order.shippingAddress.addressLine2 ? `, ${order.shippingAddress.addressLine2}` : ""}
              <br />
              {order.shippingAddress.city}, {order.shippingAddress.state} - {order.shippingAddress.pinCode}
              <br />
              Mobile: {order.shippingAddress.mobileNumber}
              <br />
              Email: {order.shippingAddress.email}
            </p>
          </div>
          {order.customerNotes && (
            <div>
              <h2 className="text-xs font-bold uppercase tracking-[0.12em] text-[#71843C]">
                Order Notes
              </h2>
              <p className="mt-2 text-xs text-[#68736B]">{order.customerNotes}</p>
            </div>
          )}
        </section>

        <div className="mt-8 overflow-x-auto">
          <table className="w-full min-w-[540px] border-collapse text-sm">
            <thead>
              <tr className="bg-[#F8F3E7] text-left text-xs uppercase tracking-wider text-[#0B3825]">
                <th className="rounded-l-lg px-3 py-2.5">Item</th>
                <th className="px-3 py-2.5 text-center">Qty</th>
                <th className="px-3 py-2.5 text-right">Rate</th>
                <th className="px-3 py-2.5 text-right">GST (Incl.)</th>
                <th className="rounded-r-lg px-3 py-2.5 text-right">Amount</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E5DFD2]">
              {order.items.map((item) => (
                <tr key={item.id}>
                  <td className="px-3 py-3">
                    <div className="font-semibold text-[#202B23]">
                      {item.productName} ({item.variantLabel})
                    </div>
                    <div className="text-xs text-[#68736B]">SKU: {item.sku}</div>
                  </td>
                  <td className="px-3 py-3 text-center">{item.quantity}</td>
                  <td className="px-3 py-3 text-right">{formatInr(item.unitPrice)}</td>
                  <td className="px-3 py-3 text-right text-xs text-[#68736B]">
                    {item.taxRatePercent.toFixed(1)}% ({formatInr(item.taxAmount)})
                  </td>
                  <td className="px-3 py-3 text-right font-semibold text-[#0B3825]">
                    {formatInr(item.lineTotalAmount)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="mt-6 flex justify-end">
          <dl className="w-full max-w-xs space-y-2 text-sm">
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
            <div className="flex justify-between border-t border-[#E5DFD2] pt-3 text-base font-bold text-[#0B3825]">
              <dt>{order.paymentStatus === "Paid" ? "Total Paid" : "Total Payable"}</dt>
              <dd>{formatInr(order.totalAmount)}</dd>
            </div>
          </dl>
        </div>

        <footer className="mt-10 border-t border-[#E5DFD2] pt-4 text-center text-xs text-[#68736B]">
          Thank you for supporting Moksha Harvest — Made with Care for Better Living.
        </footer>
      </article>
    </div>
  );
}

export default function OrderInvoicePage({ params }: { params: Promise<{ id: string }> }) {
  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-4xl px-4 py-16 text-center text-sm text-[#68736B]">
          Loading invoice...
        </div>
      }
    >
      <OrderInvoiceInner params={params} />
    </Suspense>
  );
}
