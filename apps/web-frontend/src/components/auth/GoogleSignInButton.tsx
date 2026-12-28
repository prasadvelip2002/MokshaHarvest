"use client";

import React, { useEffect, useRef, useState } from "react";
import Script from "next/script";
import { useRouter } from "next/navigation";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { storefrontApi } from "@/services/storefrontService";
import { useAuthStore } from "@/stores/useAuthStore";
import { useCartUiStore } from "@/stores/useCartUiStore";

declare global {
  interface Window {
    google?: {
      accounts: {
        id: {
          initialize: (config: {
            client_id: string;
            callback: (response: { credential?: string }) => void;
            auto_select?: boolean;
            cancel_on_tap_outside?: boolean;
          }) => void;
          renderButton: (
            parent: HTMLElement,
            options: {
              type?: "standard" | "icon";
              theme?: "outline" | "filled_blue" | "filled_black";
              size?: "large" | "medium" | "small";
              text?: "signin_with" | "signup_with" | "continue_with" | "signin";
              shape?: "rectangular" | "pill" | "circle" | "square";
              width?: number;
              logo_alignment?: "left" | "center";
            }
          ) => void;
        };
      };
    };
  }
}

function GoogleMark() {
  return (
    <svg className="h-4 w-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
      <path
        fill="#4285F4"
        d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
      />
      <path
        fill="#34A853"
        d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
      />
      <path
        fill="#FBBC05"
        d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
      />
      <path
        fill="#EA4335"
        d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
      />
    </svg>
  );
}

export function GoogleSignInButton({ mode = "signin" }: { mode?: "signin" | "signup" }) {
  const router = useRouter();
  const qc = useQueryClient();
  const { setSession } = useAuthStore();
  const { pushToast } = useCartUiStore();

  const btnContainerRef = useRef<HTMLDivElement>(null);
  const [gsiReady, setGsiReady] = useState(
    () => typeof window !== "undefined" && Boolean(window.google?.accounts?.id)
  );
  const [busy, setBusy] = useState(false);

  const envClientId = process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID?.trim() || null;

  const { data: serverConfig, isFetched } = useQuery({
    queryKey: ["google-auth-config"],
    queryFn: () => storefrontApi.getGoogleAuthConfig(),
    staleTime: 5 * 60 * 1000,
    retry: false,
  });

  const clientId = envClientId || serverConfig?.clientId || null;

  useEffect(() => {
    if (!gsiReady || !clientId || !btnContainerRef.current || !window.google?.accounts?.id) {
      return;
    }

    const container = btnContainerRef.current;
    container.innerHTML = "";

    const handleCredential = async (response: { credential?: string }) => {
      if (!response.credential) {
        pushToast("Google Sign-In cancelled", "No credential received from Google.", "error");
        return;
      }

      setBusy(true);
      try {
        const session = await storefrontApi.googleLogin(response.credential);
        setSession(session);
        await qc.invalidateQueries({ queryKey: ["cart"] });
        await qc.invalidateQueries({ queryKey: ["wishlist"] });
        pushToast(
          mode === "signup" ? "Welcome to Moksha Harvest!" : "Welcome back!",
          `Signed in with Google as ${session.fullName}`
        );
        const isAdmin = session.roles.some((r) => ["Admin", "SuperAdmin", "OrderManager"].includes(r));
        router.push(isAdmin ? "/admin" : "/account");
      } catch (err) {
        pushToast("Google Sign-In failed", (err as Error).message, "error");
      } finally {
        setBusy(false);
      }
    };

    window.google.accounts.id.initialize({
      client_id: clientId,
      callback: handleCredential,
      cancel_on_tap_outside: true,
    });

    const renderGoogleBtn = () => {
      if (!btnContainerRef.current || !window.google?.accounts?.id) return;
      const availableWidth = Math.floor(btnContainerRef.current.getBoundingClientRect().width || 300);
      const width = Math.min(380, Math.max(200, availableWidth));
      btnContainerRef.current.innerHTML = "";
      window.google.accounts.id.renderButton(btnContainerRef.current, {
        type: "standard",
        theme: "outline",
        size: "large",
        text: "continue_with",
        shape: "rectangular",
        width,
        logo_alignment: "left",
      });
    };

    renderGoogleBtn();

    const handleResize = () => renderGoogleBtn();
    window.addEventListener("resize", handleResize);
    return () => window.removeEventListener("resize", handleResize);
  }, [gsiReady, clientId, mode, pushToast, qc, router, setSession]);

  return (
    <div className="w-full">
      {clientId && (
        <Script
          src="https://accounts.google.com/gsi/client"
          strategy="afterInteractive"
          onLoad={() => setGsiReady(true)}
        />
      )}

      {clientId ? (
        <div className="relative flex min-h-[44px] w-full flex-col items-center justify-center overflow-visible">
          <div
            ref={btnContainerRef}
            className={`flex min-h-[44px] w-full items-center justify-center ${busy ? "pointer-events-none opacity-60" : ""}`}
          />
          {!gsiReady && (
            <div className="flex w-full items-center justify-center gap-2.5 rounded-xl border border-[#E5DFD2] bg-white px-4 py-2.5 text-sm font-medium text-[#68736B]">
              <GoogleMark />
              <span>Loading Google Sign-In...</span>
            </div>
          )}
          {busy && (
            <p className="mt-2 text-xs font-medium text-[#0B3825]">Signing you in with Google...</p>
          )}
        </div>
      ) : (
        <button
          type="button"
          onClick={() =>
            pushToast(
              "Google Client ID required",
              isFetched
                ? "Add Google__ClientId in apps/api-backend/.env (or NEXT_PUBLIC_GOOGLE_CLIENT_ID) to enable live Google Sign-In."
                : "Checking Google Sign-In configuration...",
              "info"
            )
          }
          className="flex w-full items-center justify-center gap-2.5 rounded-xl border border-[#E5DFD2] bg-white px-4 py-2.5 text-sm font-semibold text-[#202B23] shadow-xs transition hover:border-[#0B3825] hover:bg-[#F8F3E7]/40"
        >
          <GoogleMark />
          <span>Continue with Google</span>
        </button>
      )}
    </div>
  );
}
