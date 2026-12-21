"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { apiClient } from "@/lib/api";
import { useCartUiStore } from "@/stores/useCartUiStore";

export default function ResetPasswordPage() {
  const router = useRouter();
  const { pushToast } = useCartUiStore();
  const [email, setEmail] = useState("");
  const [token, setToken] = useState("");
  const [newPassword, setNewPassword] = useState("");

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiClient.post("/auth/reset-password", { email, token, newPassword });
      pushToast("Password updated", "Please sign in with your new password.");
      router.push("/login");
    } catch (err) {
      pushToast("Reset failed", (err as Error).message, "error");
    }
  };

  return (
    <div className="mx-auto max-w-md px-4 py-14">
      <div className="rounded-2xl border border-[#E5DFD2] bg-[#FCF9F2] p-8">
        <h1 className="font-editorial text-2xl font-bold text-[#0B3825]">Reset Password</h1>
        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          <input type="email" required placeholder="Email" value={email} onChange={(e) => setEmail(e.target.value)} className="w-full rounded-xl border border-[#E5DFD2] bg-white px-4 py-2.5 text-sm" />
          <input type="text" required placeholder="Reset Token" value={token} onChange={(e) => setToken(e.target.value)} className="w-full rounded-xl border border-[#E5DFD2] bg-white px-4 py-2.5 text-sm" />
          <input type="password" required minLength={8} placeholder="New Password" value={newPassword} onChange={(e) => setNewPassword(e.target.value)} className="w-full rounded-xl border border-[#E5DFD2] bg-white px-4 py-2.5 text-sm" />
          <button type="submit" className="w-full rounded-xl bg-[#0B3825] px-5 py-3 text-sm font-semibold text-[#F8F3E7]">
            Update Password
          </button>
        </form>
      </div>
    </div>
  );
}
