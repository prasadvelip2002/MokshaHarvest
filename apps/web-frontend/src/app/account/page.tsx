"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Eye, FileText, LogOut, MapPin, Package, Shield, User } from "lucide-react";
import { useAuthStore } from "@/stores/useAuthStore";
import { storefrontApi } from "@/services/storefrontService";
import { apiClient } from "@/lib/api";
import { useCartUiStore } from "@/stores/useCartUiStore";
import { formatInr } from "@/lib/utils";

export default function CustomerAccountPage() {
  const router = useRouter();
  const qc = useQueryClient();
  const { session, isHydrated, logout } = useAuthStore();
  const { pushToast } = useCartUiStore();
  const [tab, setTab] = useState<"orders" | "profile" | "addresses" | "security">("orders");

  const [newPwd, setNewPwd] = useState("");
  const [curPwd, setCurPwd] = useState("");

  const { data: orders } = useQuery({
    queryKey: ["my-orders"],
    queryFn: () => storefrontApi.getMyOrders(),
    enabled: Boolean(session),
  });

  const { data: addresses } = useQuery({
    queryKey: ["my-addresses"],
    queryFn: () => storefrontApi.getAddresses(),
    enabled: Boolean(session),
  });

  const { data: profile } = useQuery({
    queryKey: ["my-profile"],
    queryFn: async () => {
      const res = await apiClient.get("/customer/profile");
      return res.data.data as {
        fullName: string;
        email: string;
        phoneNumber?: string;
        whatsAppOptIn: boolean;
        emailMarketingOptIn: boolean;
      };
    },
    enabled: Boolean(session),
  });

  if (!isHydrated) {
    return <div className="mx-auto max-w-5xl p-12 text-sm text-[#68736B]">Loading account...</div>;
  }

  if (!session) {
    return (
      <div className="mx-auto max-w-lg px-4 py-16 text-center">
        <h1 className="font-editorial text-3xl font-bold text-[#0B3825]">Customer Account</h1>
        <p className="mt-2 text-sm text-[#68736B]">Please sign in to view your orders, invoices, and saved addresses.</p>
        <Link href="/login" className="mt-6 inline-block rounded-xl bg-[#0B3825] px-6 py-3 text-sm font-semibold text-[#F8F3E7]">
          Sign In
        </Link>
      </div>
    );
  }

  const handleCancelOrder = async (orderId: string) => {
    try {
      await storefrontApi.cancelOrder(orderId, "Cancelled by customer from account dashboard");
      pushToast("Order cancelled", "Your order has been cancelled.");
      qc.invalidateQueries({ queryKey: ["my-orders"] });
    } catch (err) {
      pushToast("Cannot cancel order", (err as Error).message, "error");
    }
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiClient.post("/auth/change-password", { currentPassword: curPwd, newPassword: newPwd });
      pushToast("Password changed", "Your password has been updated.");
      setCurPwd("");
      setNewPwd("");
    } catch (err) {
      pushToast("Failed", (err as Error).message, "error");
    }
  };

  return (
    <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6 lg:px-8">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#E5DFD2] pb-5">
        <div>
          <h1 className="font-editorial text-3xl font-bold text-[#0B3825]">
            Namaste, {session.fullName}
          </h1>
          <p className="text-xs text-[#68736B]">{session.email}</p>
        </div>
        <button
          type="button"
          onClick={async () => {
            await logout();
            router.push("/");
          }}
          className="inline-flex items-center gap-2 rounded-xl border border-[#E5DFD2] bg-white px-4 py-2 text-xs font-semibold text-[#801D35]"
        >
          <LogOut className="h-4 w-4" /> Logout
        </button>
      </div>

      <div className="mt-6 flex flex-wrap gap-2">
        {[
          { key: "orders", label: "My Orders", icon: Package },
          { key: "addresses", label: "Saved Addresses", icon: MapPin },
          { key: "profile", label: "Profile & Preferences", icon: User },
          { key: "security", label: "Change Password", icon: Shield },
        ].map((item) => {
          const Icon = item.icon;
          return (
            <button
              key={item.key}
              type="button"
              onClick={() => setTab(item.key as typeof tab)}
              className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold transition ${
                tab === item.key
                  ? "bg-[#0B3825] text-[#F8F3E7]"
                  : "border border-[#E5DFD2] bg-[#FCF9F2] text-[#202B23]"
              }`}
            >
              <Icon className="h-4 w-4" /> {item.label}
            </button>
          );
        })}
      </div>

      <div className="mt-6">
        {tab === "orders" && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-xs text-[#68736B]">
                Showing {orders?.length ?? 0} order(s) placed with your account.
              </p>
              <Link
                href="/orders"
                className="inline-flex items-center gap-1 rounded-lg border border-[#0B3825] bg-white px-3 py-1.5 text-xs font-semibold text-[#0B3825] hover:bg-[#0B3825]/5"
              >
                Open Full My Orders Page →
              </Link>
            </div>
            {!orders || orders.length === 0 ? (
              <div className="rounded-2xl border border-[#E5DFD2] bg-[#FCF9F2] p-10 text-center">
                <p className="text-sm text-[#68736B]">You have not placed any orders yet.</p>
                <Link href="/shop" className="mt-4 inline-block rounded-xl bg-[#0B3825] px-5 py-2.5 text-sm font-semibold text-[#F8F3E7]">
                  Start Shopping
                </Link>
              </div>
            ) : (
              orders.map((o) => (
                <div
                  key={o.id}
                  className="flex flex-col justify-between gap-4 rounded-2xl border border-[#E5DFD2] bg-[#FCF9F2] p-5 sm:flex-row sm:items-center"
                >
                  <div>
                    <Link
                      href={`/orders/${o.id}?orderNumber=${encodeURIComponent(o.orderNumber)}`}
                      className="font-editorial text-lg font-bold text-[#0B3825] hover:underline"
                    >
                      {o.orderNumber}
                    </Link>
                    <div className="text-xs text-[#68736B]">
                      {new Date(o.createdAtUtc).toLocaleDateString("en-IN")} • {o.itemCount} items •{" "}
                      {o.paymentMethod} ({o.paymentStatus})
                    </div>
                    <span className="mt-2 inline-block rounded-full bg-[#0B3825]/10 px-3 py-0.5 text-xs font-semibold text-[#0B3825]">
                      {o.orderStatus.replace(/([a-z])([A-Z])/g, "$1 $2")}
                    </span>
                  </div>
                  <div className="flex flex-wrap items-center gap-2.5">
                    <span className="mr-1 text-lg font-bold text-[#0B3825]">{formatInr(o.totalAmount)}</span>
                    <Link
                      href={`/orders/${o.id}?orderNumber=${encodeURIComponent(o.orderNumber)}`}
                      className="inline-flex items-center gap-1 rounded-lg bg-[#0B3825] px-3 py-1.5 text-xs font-semibold text-[#F8F3E7] hover:bg-[#07281A]"
                    >
                      <Eye className="h-3.5 w-3.5" /> View Order
                    </Link>
                    <Link
                      href={`/track-order?orderNumber=${encodeURIComponent(o.orderNumber)}`}
                      className="rounded-lg border border-[#0B3825] px-3 py-1.5 text-xs font-semibold text-[#0B3825] hover:bg-[#0B3825]/5"
                    >
                      Track
                    </Link>
                    <Link
                      href={`/orders/${o.id}/invoice?orderNumber=${encodeURIComponent(o.orderNumber)}`}
                      className="inline-flex items-center gap-1 rounded-lg border border-[#E5DFD2] bg-white px-3 py-1.5 text-xs font-semibold hover:border-[#0B3825]"
                    >
                      <FileText className="h-3.5 w-3.5" /> Invoice
                    </Link>
                    {(o.orderStatus === "PendingPayment" || o.orderStatus === "Confirmed") && (
                      <button
                        type="button"
                        onClick={() => handleCancelOrder(o.id)}
                        className="rounded-lg border border-[#801D35]/40 px-3 py-1.5 text-xs font-semibold text-[#801D35]"
                      >
                        Cancel
                      </button>
                    )}
                  </div>
                </div>
              ))
            )}
          </div>
        )}

        {tab === "addresses" && (
          <div className="grid gap-4 sm:grid-cols-2">
            {(addresses ?? []).map((a) => (
              <div key={a.id} className="rounded-2xl border border-[#E5DFD2] bg-[#FCF9F2] p-5 text-sm">
                <div className="font-bold text-[#0B3825]">{a.fullName} ({a.addressType})</div>
                <p className="mt-1 text-xs text-[#68736B]">
                  {a.addressLine1}, {a.addressLine2} {a.city}, {a.district}, {a.state} - {a.pinCode}
                </p>
                <p className="mt-1 text-xs text-[#68736B]">Mobile: {a.mobileNumber}</p>
                <button
                  type="button"
                  onClick={async () => {
                    await storefrontApi.deleteAddress(a.id);
                    qc.invalidateQueries({ queryKey: ["my-addresses"] });
                  }}
                  className="mt-3 text-xs font-semibold text-[#801D35] hover:underline"
                >
                  Remove Address
                </button>
              </div>
            ))}
            {(!addresses || addresses.length === 0) && (
              <p className="text-sm text-[#68736B]">Addresses entered at checkout will appear here.</p>
            )}
          </div>
        )}

        {tab === "profile" && profile && (
          <div className="max-w-lg rounded-2xl border border-[#E5DFD2] bg-[#FCF9F2] p-6 text-sm">
            <div><strong>Full Name:</strong> {profile.fullName}</div>
            <div className="mt-2"><strong>Email:</strong> {profile.email}</div>
            <div className="mt-2"><strong>Phone:</strong> {profile.phoneNumber || "Not set"}</div>
            <div className="mt-2"><strong>WhatsApp Notifications:</strong> {profile.whatsAppOptIn ? "Opted In" : "Opted Out"}</div>
            <div className="mt-2"><strong>Email Updates:</strong> {profile.emailMarketingOptIn ? "Opted In" : "Opted Out"}</div>
          </div>
        )}

        {tab === "security" && (
          <form onSubmit={handleChangePassword} className="max-w-md space-y-4 rounded-2xl border border-[#E5DFD2] bg-[#FCF9F2] p-6">
            <h2 className="font-editorial text-lg font-bold text-[#0B3825]">Change Password</h2>
            <input type="password" required placeholder="Current Password" value={curPwd} onChange={(e) => setCurPwd(e.target.value)} className="w-full rounded-xl border border-[#E5DFD2] bg-white px-4 py-2.5 text-sm" />
            <input type="password" required minLength={8} placeholder="New Password" value={newPwd} onChange={(e) => setNewPwd(e.target.value)} className="w-full rounded-xl border border-[#E5DFD2] bg-white px-4 py-2.5 text-sm" />
            <button type="submit" className="rounded-xl bg-[#0B3825] px-5 py-2.5 text-sm font-semibold text-[#F8F3E7]">
              Update Password
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
