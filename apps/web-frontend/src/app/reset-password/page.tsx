"use client";

import React, { Suspense, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { apiClient } from "@/lib/api";
import { useCartUiStore } from "@/stores/useCartUiStore";

function ResetPasswordInner() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { pushToast } = useCartUiStore();

  const [email, setEmail] = useState(searchParams.get("email") ?? "");
  const [token, setToken] = useState(searchParams.get("token") ?? "");
  const [newPassword, setNewPassword] = useState("");
  const [busy, setBusy] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      await apiClient.post("/auth/reset-password", { email, token, newPassword });
      pushToast("Password updated", "Please sign in with your new password.");
      router.push("/login");
    } catch (err) {
      pushToast("Reset failed", (err as Error).message, "error");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="mx-auto max-w-md px-4 py-14 sm:px-6">
      <div className="rounded-2xl border border-[#E5DFD2] bg-[#FCF9F2] p-8 shadow-sm">
        <h1 className="font-editorial text-2xl font-bold text-[#0B3825]">Reset Password</h1>
        <p className="mt-1.5 text-sm text-[#68736B]">
          Prefer a 6-digit email OTP?{" "}
          <Link href="/forgot-password" className="font-semibold text-[#0B3825] underline">
            Use Forgot Password OTP flow
          </Link>
          .
        </p>

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          <div>
            <label htmlFor="rp-email" className="mb-1 block text-xs font-semibold">Email Address</label>
            <input
              id="rp-email"
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full rounded-xl border border-[#E5DFD2] bg-white px-4 py-2.5 text-sm"
            />
          </div>
          <div>
            <label htmlFor="rp-token" className="mb-1 block text-xs font-semibold">Reset Token</label>
            <input
              id="rp-token"
              type="text"
              required
              value={token}
              onChange={(e) => setToken(e.target.value)}
              className="w-full rounded-xl border border-[#E5DFD2] bg-white px-4 py-2.5 text-sm"
            />
          </div>
          <div>
            <label htmlFor="rp-pwd" className="mb-1 block text-xs font-semibold">New Password</label>
            <input
              id="rp-pwd"
              type="password"
              required
              minLength={8}
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              className="w-full rounded-xl border border-[#E5DFD2] bg-white px-4 py-2.5 text-sm"
            />
          </div>
          <button
            type="submit"
            disabled={busy}
            className="w-full rounded-xl bg-[#0B3825] px-5 py-3 text-sm font-semibold text-[#F8F3E7] disabled:opacity-60"
          >
            {busy ? "Updating..." : "Update Password"}
          </button>
        </form>
      </div>
    </div>
  );
}

export default function ResetPasswordPage() {
  return (
    <Suspense fallback={<div className="mx-auto max-w-md p-14 text-center text-sm text-[#68736B]">Loading...</div>}>
      <ResetPasswordInner />
    </Suspense>
  );
}
