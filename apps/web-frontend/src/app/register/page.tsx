"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useQueryClient } from "@tanstack/react-query";
import { storefrontApi } from "@/services/storefrontService";
import { useAuthStore } from "@/stores/useAuthStore";
import { useCartUiStore } from "@/stores/useCartUiStore";

export default function RegisterPage() {
  const router = useRouter();
  const qc = useQueryClient();
  const { setSession } = useAuthStore();
  const { pushToast } = useCartUiStore();

  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [phoneNumber, setPhoneNumber] = useState("");
  const [password, setPassword] = useState("");
  const [whatsAppOptIn, setWhatsAppOptIn] = useState(false);
  const [emailMarketingOptIn, setEmailMarketingOptIn] = useState(false);
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      const session = await storefrontApi.register({
        fullName,
        email,
        phoneNumber: phoneNumber || undefined,
        password,
        whatsAppOptIn,
        emailMarketingOptIn,
      });
      setSession(session);
      await qc.invalidateQueries({ queryKey: ["cart"] });
      await qc.invalidateQueries({ queryKey: ["wishlist"] });
      pushToast("Account created", "Welcome to Moksha Harvest!");
      router.push("/account");
    } catch (err) {
      pushToast("Registration failed", (err as Error).message, "error");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="mx-auto max-w-md px-4 py-12 sm:px-6">
      <div className="rounded-2xl border border-[#E5DFD2] bg-[#FCF9F2] p-8 shadow-sm">
        <h1 className="font-editorial text-3xl font-bold text-[#0B3825]">Create Account</h1>
        <p className="mt-1 text-sm text-[#68736B]">
          Save delivery addresses, track orders, and manage preferences.
        </p>

        <form onSubmit={handleSubmit} className="mt-6 space-y-4">
          <div>
            <label className="mb-1 block text-xs font-semibold">Full Name *</label>
            <input
              type="text"
              required
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              className="w-full rounded-xl border border-[#E5DFD2] bg-white px-4 py-2.5 text-sm outline-none focus:border-[#0B3825]"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold">Email Address *</label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full rounded-xl border border-[#E5DFD2] bg-white px-4 py-2.5 text-sm outline-none focus:border-[#0B3825]"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold">Mobile Number (India)</label>
            <input
              type="tel"
              placeholder="9876543210"
              value={phoneNumber}
              onChange={(e) => setPhoneNumber(e.target.value)}
              className="w-full rounded-xl border border-[#E5DFD2] bg-white px-4 py-2.5 text-sm outline-none focus:border-[#0B3825]"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold">
              Password * <span className="font-normal text-[#68736B]">(min 8 chars, upper, lower &amp; digit)</span>
            </label>
            <input
              type="password"
              required
              minLength={8}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full rounded-xl border border-[#E5DFD2] bg-white px-4 py-2.5 text-sm outline-none focus:border-[#0B3825]"
            />
          </div>
          <label className="flex items-start gap-2 text-xs text-[#68736B]">
            <input
              type="checkbox"
              checked={whatsAppOptIn}
              onChange={(e) => setWhatsAppOptIn(e.target.checked)}
              className="mt-0.5"
            />
            <span>Opt-in to WhatsApp order status notifications.</span>
          </label>
          <label className="flex items-start gap-2 text-xs text-[#68736B]">
            <input
              type="checkbox"
              checked={emailMarketingOptIn}
              onChange={(e) => setEmailMarketingOptIn(e.target.checked)}
              className="mt-0.5"
            />
            <span>I consent to receive occasional product updates via email.</span>
          </label>
          <button
            type="submit"
            disabled={loading}
            className="w-full rounded-xl bg-[#0B3825] px-5 py-3 text-sm font-semibold text-[#F8F3E7] hover:bg-[#07281A] disabled:opacity-60"
          >
            {loading ? "Creating Account..." : "Create Account"}
          </button>
        </form>

        <p className="mt-6 text-center text-xs text-[#68736B]">
          Already have an account?{" "}
          <Link href="/login" className="font-semibold text-[#0B3825] underline">
            Sign In
          </Link>
        </p>
      </div>
    </div>
  );
}
