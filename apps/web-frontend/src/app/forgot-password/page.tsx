"use client";

import React, { useState } from "react";
import Link from "next/link";
import { apiClient } from "@/lib/api";
import { useCartUiStore } from "@/stores/useCartUiStore";

export default function ForgotPasswordPage() {
  const { pushToast } = useCartUiStore();
  const [email, setEmail] = useState("");
  const [sent, setSent] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiClient.post("/auth/forgot-password", { email });
      setSent(true);
      pushToast("Check your email", "If an account exists, reset instructions have been sent.");
    } catch (err) {
      pushToast("Error", (err as Error).message, "error");
    }
  };

  return (
    <div className="mx-auto max-w-md px-4 py-14">
      <div className="rounded-2xl border border-[#E5DFD2] bg-[#FCF9F2] p-8">
        <h1 className="font-editorial text-2xl font-bold text-[#0B3825]">Forgot Password</h1>
        <p className="mt-1 text-sm text-[#68736B]">Enter your registered email to receive a reset token.</p>
        {sent ? (
          <div className="mt-5 space-y-3 text-sm text-[#202B23]">
            <p>Instructions sent! Once you have your token, continue to reset your password.</p>
            <Link href="/reset-password" className="inline-block rounded-xl bg-[#0B3825] px-5 py-2.5 text-xs font-semibold text-[#F8F3E7]">
              Reset Password
            </Link>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="mt-5 space-y-4">
            <input
              type="email"
              required
              placeholder="you@example.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full rounded-xl border border-[#E5DFD2] bg-white px-4 py-2.5 text-sm"
            />
            <button type="submit" className="w-full rounded-xl bg-[#0B3825] px-5 py-3 text-sm font-semibold text-[#F8F3E7]">
              Send Reset Instructions
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
