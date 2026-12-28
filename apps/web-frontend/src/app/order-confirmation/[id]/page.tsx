"use client";

import React, { use } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { CheckCircle2, Clock, FileText, Package } from "lucide-react";
import { storefrontApi } from "@/services/storefrontService";
import { formatInr } from "@/lib/utils";

export default function OrderConfirmationPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const searchParams = useSearchParams();
  const orderNumber = searchParams.get("orderNumber") ?? undefined;

  const { data: order, isLoading } = useQuery({
    queryKey: ["order-detail", id, orderNumber],
    queryFn: () => storefrontApi.getOrderDetail(id, orderNumber),
  });

  if (isLoading) {
    return <div className="mx-auto max-w-3xl p-12 text-center text-sm text-[#68736B]">Loading order confirmation...</div>;
  }

  if (!order) {
    return (
      <div className="mx-auto max-w-3xl p-12 text-center">
        <h1 className="font-editorial text-2xl font-bold text-[#0B3825]">Order Confirmation</h1>
        <p className="mt-2 text-sm text-[#68736B]">Use Track Order with your Order Number to view status.</p>
        <Link href="/track-order" className="mt-4 inline-block rounded-xl bg-[#0B3825] px-5 py-2.5 text-sm font-semibold text-[#F8F3E7]">
          Track Order
        </Link>
      </div>
    );
  }

  const isConfirmed = order.orderStatus !== "PendingPayment" && order.orderStatus !== "Cancelled";

  return (
    <div className="mx-auto max-w-3xl px-4 py-12 sm:px-6">
      <div className="rounded-2xl border border-[#E5DFD2] bg-[#FCF9F2] p-8 text-center">
        {isConfirmed ? (
          <CheckCircle2 className="mx-auto h-12 w-12 text-[#0B3825]" />
        ) : (
          <Clock className="mx-auto h-12 w-12 text-[#C89B3C]" />
        )}

        <h1 className="font-editorial mt-4 text-3xl font-bold text-[#0B3825]">
          {isConfirmed ? "Order Confirmed!" : `Order Reserved (${order.orderStatus})`}
        </h1>
        <p className="mt-2 text-sm text-[#68736B]">
          Order Number: <strong className="text-[#202B23]">{order.orderNumber}</strong> • Payment:{" "}
          <strong>{order.paymentMethod}</strong> ({order.paymentStatus})
        </p>

        {!isConfirmed && order.paymentMethod === "Razorpay" && (
          <div className="mt-4 rounded-xl border border-[#C89B3C]/50 bg-[#F8F3E7] p-4 text-xs leading-relaxed text-[#593822]">
            <strong>No online payment was captured yet.</strong> Razorpay merchant keys are not
            configured in this local environment, so checkout reserved this order as{" "}
            <strong>Pending Payment</strong>. Configure live/test Razorpay keys (
            <code>Razorpay__KeyId</code> &amp; <code>Razorpay__KeySecret</code>) to accept online
            payments, or use Cash on Delivery when testing locally.
          </div>
        )}

        <div className="mt-6 rounded-xl border border-[#E5DFD2] bg-white p-5 text-left text-sm">
          <h2 className="font-editorial text-lg font-bold text-[#0B3825]">Items Ordered</h2>
          <div className="mt-3 divide-y divide-[#E5DFD2]">
            {order.items.map((item) => (
              <div key={item.id} className="flex justify-between py-2">
                <span>
                  {item.productName} ({item.variantLabel}) × {item.quantity}
                </span>
                <span className="font-semibold">{formatInr(item.lineTotalAmount)}</span>
              </div>
            ))}
          </div>
          <div className="mt-3 flex justify-between border-t border-[#E5DFD2] pt-3 font-bold text-[#0B3825]">
            <span>Total</span>
            <span>{formatInr(order.totalAmount)}</span>
          </div>
        </div>

        <div className="mt-6 flex flex-wrap justify-center gap-3">
          <Link
            href={`/orders/${order.id}?orderNumber=${encodeURIComponent(order.orderNumber)}`}
            className="inline-flex items-center gap-2 rounded-xl bg-[#0B3825] px-5 py-2.5 text-sm font-semibold text-[#F8F3E7]"
          >
            <Package className="h-4 w-4" /> View Order Details
          </Link>
          <Link
            href={`/track-order?orderNumber=${encodeURIComponent(order.orderNumber)}`}
            className="inline-flex items-center gap-2 rounded-xl border border-[#0B3825] px-5 py-2.5 text-sm font-semibold text-[#0B3825]"
          >
            <Package className="h-4 w-4" /> Track Order
          </Link>
          <Link
            href={`/orders/${order.id}/invoice?orderNumber=${encodeURIComponent(order.orderNumber)}`}
            className="inline-flex items-center gap-2 rounded-xl border border-[#0B3825] px-5 py-2.5 text-sm font-semibold text-[#0B3825]"
          >
            <FileText className="h-4 w-4" /> View Invoice
          </Link>
        </div>
      </div>
    </div>
  );
}
