"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, CheckCircle2, Eye, EyeOff, KeyRound, Mail, ShieldCheck } from "lucide-react";
import { storefrontApi } from "@/services/storefrontService";
import { useCartUiStore } from "@/stores/useCartUiStore";

type Step = "email" | "otp" | "password";

export default function ForgotPasswordPage() {
  const router = useRouter();
  const { pushToast } = useCartUiStore();

  const [step, setStep] = useState<Step>("email");
  const [email, setEmail] = useState("");
  const [digits, setDigits] = useState<string[]>(["", "", "", "", "", ""]);
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);

  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [emailConfigured, setEmailConfigured] = useState(true);
  const [expiresInMin, setExpiresInMin] = useState(10);
  const [resendCooldown, setResendCooldown] = useState(0);

  const otpRefs = useRef<Array<HTMLInputElement | null>>([]);
  const otpCode = digits.join("");

  useEffect(() => {
    if (resendCooldown <= 0) return;
    const timer = setInterval(() => {
      setResendCooldown((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);
    return () => clearInterval(timer);
  }, [resendCooldown]);

  const sendOtp = async (targetEmail: string) => {
    setErrorMsg(null);
    setBusy(true);
    try {
      const res = await storefrontApi.requestPasswordResetOtp(targetEmail.trim());
      setEmailConfigured(res.emailConfigured);
      setExpiresInMin(res.expiresInMinutes || 10);
      setDigits(["", "", "", "", "", ""]);
      setStep("otp");
      setResendCooldown(60);
      pushToast(
        "OTP Sent",
        res.emailConfigured
          ? `If an account exists for ${targetEmail}, a 6-digit OTP has been emailed.`
          : "OTP generated locally. Check the API server console log for your 6-digit code."
      );
      setTimeout(() => otpRefs.current[0]?.focus(), 80);
    } catch (err) {
      const msg = (err as Error).message;
      setErrorMsg(msg);
      pushToast("Could not send OTP", msg, "error");
    } finally {
      setBusy(false);
    }
  };

  const handleEmailSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    await sendOtp(email);
  };

  const handleDigitChange = (index: number, value: string) => {
    const clean = value.replace(/\D/g, "");
    if (!clean) {
      const next = [...digits];
      next[index] = "";
      setDigits(next);
      return;
    }

    if (clean.length > 1) {
      // Handle paste or autofill inside a single input
      const next = [...digits];
      for (let i = 0; i < 6; i++) {
        next[i] = clean[i] ?? "";
      }
      setDigits(next);
      const focusIdx = Math.min(5, clean.length - 1);
      otpRefs.current[focusIdx]?.focus();
      return;
    }

    const next = [...digits];
    next[index] = clean[0];
    setDigits(next);
    if (index < 5) otpRefs.current[index + 1]?.focus();
  };

  const handleDigitKeyDown = (index: number, e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Backspace" && !digits[index] && index > 0) {
      otpRefs.current[index - 1]?.focus();
    } else if (e.key === "ArrowLeft" && index > 0) {
      otpRefs.current[index - 1]?.focus();
    } else if (e.key === "ArrowRight" && index < 5) {
      otpRefs.current[index + 1]?.focus();
    }
  };

  const handleOtpPaste = (e: React.ClipboardEvent<HTMLInputElement>) => {
    e.preventDefault();
    const pasted = e.clipboardData.getData("text").replace(/\D/g, "").slice(0, 6);
    if (!pasted) return;
    const next = ["", "", "", "", "", ""];
    for (let i = 0; i < pasted.length; i++) next[i] = pasted[i];
    setDigits(next);
    otpRefs.current[Math.min(5, pasted.length - 1)]?.focus();
  };

  const handleVerifyOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (otpCode.length !== 6) {
      setErrorMsg("Please enter all 6 digits of your OTP.");
      return;
    }
    setErrorMsg(null);
    setBusy(true);
    try {
      await storefrontApi.verifyPasswordResetOtp(email.trim(), otpCode);
      setStep("password");
      pushToast("OTP Verified", "Now choose a strong new password.");
    } catch (err) {
      const msg = (err as Error).message;
      setErrorMsg(msg);
      pushToast("Verification failed", msg, "error");
    } finally {
      setBusy(false);
    }
  };

  const handleResetPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (newPassword.length < 8) {
      setErrorMsg("Password must be at least 8 characters long.");
      return;
    }
    if (newPassword !== confirmPassword) {
      setErrorMsg("Passwords do not match.");
      return;
    }
    setErrorMsg(null);
    setBusy(true);
    try {
      await storefrontApi.resetPasswordWithOtp(email.trim(), otpCode, newPassword);
      pushToast("Password Updated", "Please sign in with your new password.");
      router.push("/login");
    } catch (err) {
      const msg = (err as Error).message;
      setErrorMsg(msg);
      pushToast("Reset failed", msg, "error");
    } finally {
      setBusy(false);
    }
  };

  const stepIndex = step === "email" ? 1 : step === "otp" ? 2 : 3;

  return (
    <div className="mx-auto max-w-md px-4 py-14 sm:px-6">
      <div className="rounded-2xl border border-[#E5DFD2] bg-[#FCF9F2] p-8 shadow-sm">
        {/* Progress Indicator */}
        <div className="mb-6 flex items-center justify-between gap-2 text-[11px] font-semibold uppercase tracking-wider text-[#68736B]">
          {[
            { num: 1, label: "Email" },
            { num: 2, label: "Verify OTP" },
            { num: 3, label: "New Password" },
          ].map((s) => (
            <div key={s.num} className="flex flex-1 items-center gap-1.5">
              <span
                className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-xs font-bold ${
                  stepIndex > s.num
                    ? "bg-[#71843C] text-white"
                    : stepIndex === s.num
                    ? "bg-[#0B3825] text-[#F8F3E7]"
                    : "border border-[#E5DFD2] bg-white text-[#68736B]"
                }`}
              >
                {stepIndex > s.num ? <CheckCircle2 className="h-3.5 w-3.5" /> : s.num}
              </span>
              <span className={stepIndex === s.num ? "text-[#0B3825]" : ""}>{s.label}</span>
            </div>
          ))}
        </div>

        {/* STEP 1: EMAIL */}
        {step === "email" && (
          <>
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#0B3825]/10 text-[#0B3825]">
              <Mail className="h-5 w-5" />
            </div>
            <h1 className="font-editorial mt-4 text-3xl font-bold text-[#0B3825]">Forgot Password</h1>
            <p className="mt-1.5 text-sm text-[#68736B]">
              Enter your registered email address. We&apos;ll send you a 6-digit verification code
              (OTP) to reset your password.
            </p>

            {errorMsg && (
              <div className="mt-4 rounded-xl border border-[#801D35]/30 bg-[#FDF2F4] px-3.5 py-2.5 text-xs font-medium text-[#801D35]">
                {errorMsg}
              </div>
            )}

            <form onSubmit={handleEmailSubmit} className="mt-5 space-y-4">
              <div>
                <label htmlFor="fp-email" className="mb-1 block text-xs font-semibold text-[#202B23]">
                  Registered Email Address
                </label>
                <input
                  id="fp-email"
                  type="email"
                  required
                  autoComplete="email"
                  placeholder="you@example.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full rounded-xl border border-[#E5DFD2] bg-white px-4 py-2.5 text-sm outline-none focus:border-[#0B3825]"
                />
              </div>
              <button
                type="submit"
                disabled={busy}
                className="w-full rounded-xl bg-[#0B3825] px-5 py-3 text-sm font-semibold text-[#F8F3E7] transition hover:bg-[#07281A] disabled:opacity-60"
              >
                {busy ? "Sending OTP..." : "Send 6-Digit OTP"}
              </button>
            </form>
          </>
        )}

        {/* STEP 2: VERIFY 6-DIGIT OTP */}
        {step === "otp" && (
          <>
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#0B3825]/10 text-[#0B3825]">
              <ShieldCheck className="h-5 w-5" />
            </div>
            <h1 className="font-editorial mt-4 text-2xl font-bold text-[#0B3825]">
              Enter Verification Code
            </h1>
            <p className="mt-1.5 text-sm text-[#68736B]">
              We sent a 6-digit OTP to <strong className="text-[#202B23]">{email}</strong>. Valid
              for {expiresInMin} minutes.
            </p>

            {!emailConfigured && (
              <div className="mt-4 rounded-xl border border-[#C89B3C]/60 bg-[#F8F3E7] px-3.5 py-2.5 text-xs leading-relaxed text-[#593822]">
                <strong>Local dev mode:</strong> SMTP email is not configured yet in{" "}
                <code>apps/api-backend/.env</code>. Check the API server console log for your
                6-digit OTP code.
              </div>
            )}

            {errorMsg && (
              <div className="mt-4 rounded-xl border border-[#801D35]/30 bg-[#FDF2F4] px-3.5 py-2.5 text-xs font-medium text-[#801D35]">
                {errorMsg}
              </div>
            )}

            <form onSubmit={handleVerifyOtp} className="mt-5 space-y-5">
              <div className="flex justify-between gap-2" role="group" aria-label="6-digit OTP code">
                {digits.map((digit, idx) => (
                  <input
                    key={idx}
                    ref={(el) => {
                      otpRefs.current[idx] = el;
                    }}
                    type="text"
                    inputMode="numeric"
                    autoComplete={idx === 0 ? "one-time-code" : "off"}
                    maxLength={6}
                    aria-label={`OTP digit ${idx + 1}`}
                    value={digit}
                    onChange={(e) => handleDigitChange(idx, e.target.value)}
                    onKeyDown={(e) => handleDigitKeyDown(idx, e)}
                    onPaste={handleOtpPaste}
                    className="h-12 w-full rounded-xl border border-[#E5DFD2] bg-white text-center text-lg font-bold text-[#0B3825] outline-none transition focus:border-[#0B3825] focus:ring-2 focus:ring-[#0B3825]/15"
                  />
                ))}
              </div>

              <button
                type="submit"
                disabled={busy || otpCode.length !== 6}
                className="w-full rounded-xl bg-[#0B3825] px-5 py-3 text-sm font-semibold text-[#F8F3E7] transition hover:bg-[#07281A] disabled:opacity-60"
              >
                {busy ? "Verifying..." : "Verify OTP"}
              </button>
            </form>

            <div className="mt-5 flex items-center justify-between text-xs">
              <button
                type="button"
                onClick={() => {
                  setErrorMsg(null);
                  setStep("email");
                }}
                className="inline-flex items-center gap-1 font-medium text-[#68736B] hover:text-[#0B3825]"
              >
                <ArrowLeft className="h-3.5 w-3.5" /> Change email
              </button>
              <button
                type="button"
                disabled={resendCooldown > 0 || busy}
                onClick={() => sendOtp(email)}
                className="font-semibold text-[#0B3825] underline disabled:text-[#68736B] disabled:no-underline"
              >
                {resendCooldown > 0 ? `Resend OTP in ${resendCooldown}s` : "Resend OTP"}
              </button>
            </div>
          </>
        )}

        {/* STEP 3: NEW PASSWORD */}
        {step === "password" && (
          <>
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#0B3825]/10 text-[#0B3825]">
              <KeyRound className="h-5 w-5" />
            </div>
            <h1 className="font-editorial mt-4 text-2xl font-bold text-[#0B3825]">
              Set New Password
            </h1>
            <p className="mt-1.5 text-sm text-[#68736B]">
              OTP verified for <strong className="text-[#202B23]">{email}</strong>. Create a new
              password for your account.
            </p>

            {errorMsg && (
              <div className="mt-4 rounded-xl border border-[#801D35]/30 bg-[#FDF2F4] px-3.5 py-2.5 text-xs font-medium text-[#801D35]">
                {errorMsg}
              </div>
            )}

            <form onSubmit={handleResetPassword} className="mt-5 space-y-4">
              <div>
                <label htmlFor="fp-new-pwd" className="mb-1 block text-xs font-semibold text-[#202B23]">
                  New Password <span className="font-normal text-[#68736B]">(min 8 chars, upper, lower &amp; digit)</span>
                </label>
                <div className="relative">
                  <input
                    id="fp-new-pwd"
                    type={showPassword ? "text" : "password"}
                    required
                    minLength={8}
                    autoComplete="new-password"
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    className="w-full rounded-xl border border-[#E5DFD2] bg-white px-4 py-2.5 pr-10 text-sm outline-none focus:border-[#0B3825]"
                  />
                  <button
                    type="button"
                    aria-label={showPassword ? "Hide password" : "Show password"}
                    onClick={() => setShowPassword((v) => !v)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-[#68736B] hover:text-[#0B3825]"
                  >
                    {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>
              <div>
                <label htmlFor="fp-confirm-pwd" className="mb-1 block text-xs font-semibold text-[#202B23]">
                  Confirm New Password
                </label>
                <input
                  id="fp-confirm-pwd"
                  type={showPassword ? "text" : "password"}
                  required
                  minLength={8}
                  autoComplete="new-password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  className="w-full rounded-xl border border-[#E5DFD2] bg-white px-4 py-2.5 text-sm outline-none focus:border-[#0B3825]"
                />
              </div>
              <button
                type="submit"
                disabled={busy}
                className="w-full rounded-xl bg-[#0B3825] px-5 py-3 text-sm font-semibold text-[#F8F3E7] transition hover:bg-[#07281A] disabled:opacity-60"
              >
                {busy ? "Updating Password..." : "Reset Password"}
              </button>
            </form>
          </>
        )}

        <p className="mt-6 border-t border-[#E5DFD2] pt-4 text-center text-xs text-[#68736B]">
          Remembered your password?{" "}
          <Link href="/login" className="font-semibold text-[#0B3825] underline">
            Back to Sign In
          </Link>
        </p>
      </div>
    </div>
  );
}
