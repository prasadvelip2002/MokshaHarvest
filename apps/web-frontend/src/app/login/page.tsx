"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useQueryClient } from "@tanstack/react-query";
import { storefrontApi } from "@/services/storefrontService";
import { useAuthStore } from "@/stores/useAuthStore";
import { useCartUiStore } from "@/stores/useCartUiStore";
import { GoogleSignInButton } from "@/components/auth/GoogleSignInButton";

export default function LoginPage() {
  const router = useRouter();
  const qc = useQueryClient();
  const { setSession } = useAuthStore();
  const { pushToast } = useCartUiStore();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      const session = await storefrontApi.login(email, password);
      setSession(session);
      await qc.invalidateQueries({ queryKey: ["cart"] });
      await qc.invalidateQueries({ queryKey: ["wishlist"] });
      pushToast("Welcome back!", `Signed in as ${session.fullName}`);

      const isAdmin = session.roles.some((r) => ["Admin", "SuperAdmin", "OrderManager"].includes(r));
      router.push(isAdmin ? "/admin" : "/account");
    } catch (err) {
      pushToast("Sign in failed", (err as Error).message, "error");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="mx-auto max-w-md px-4 py-10 pb-24 sm:px-6 sm:py-14">
      <div className="rounded-2xl border border-[#E5DFD2] bg-[#FCF9F2] p-5 shadow-sm sm:p-8">
        <h1 className="font-editorial text-3xl font-bold text-[#0B3825]">Sign In</h1>
        <p className="mt-1 text-sm text-[#68736B]">
          Access your orders, saved addresses, and wishlist.
        </p>

        <div className="mt-6">
          <GoogleSignInButton mode="signin" />
          <div className="my-5 flex items-center gap-3 text-[11px] font-medium uppercase tracking-wider text-[#68736B]">
            <span className="h-px flex-1 bg-[#E5DFD2]" />
            <span>or continue with email</span>
            <span className="h-px flex-1 bg-[#E5DFD2]" />
          </div>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label htmlFor="login-email" className="mb-1 block text-xs font-semibold">Email Address</label>
            <input
              id="login-email"
              type="email"
              required
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full rounded-xl border border-[#E5DFD2] bg-white px-4 py-2.5 text-sm outline-none focus:border-[#0B3825]"
            />
          </div>
          <div>
            <label htmlFor="login-password" className="mb-1 block text-xs font-semibold">Password</label>
            <input
              id="login-password"
              type="password"
              required
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full rounded-xl border border-[#E5DFD2] bg-white px-4 py-2.5 text-sm outline-none focus:border-[#0B3825]"
            />
          </div>
          <div className="flex justify-end">
            <Link href="/forgot-password" className="text-xs font-semibold text-[#0B3825] hover:underline">
              Forgot Password?
            </Link>
          </div>
          <button
            type="submit"
            disabled={loading}
            className="w-full rounded-xl bg-[#0B3825] px-5 py-3 text-sm font-semibold text-[#F8F3E7] hover:bg-[#07281A] disabled:opacity-60"
          >
            {loading ? "Signing In..." : "Sign In"}
          </button>
        </form>

        <p className="mt-6 text-center text-xs text-[#68736B]">
          New to Moksha Harvest?{" "}
          <Link href="/register" className="font-semibold text-[#0B3825] underline">
            Create an Account
          </Link>
        </p>
      </div>
    </div>
  );
}
