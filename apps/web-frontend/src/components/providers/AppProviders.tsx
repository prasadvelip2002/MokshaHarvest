"use client";

import React, { useEffect, useState } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { X } from "lucide-react";
import { useAuthStore } from "@/stores/useAuthStore";
import { useCartUiStore } from "@/stores/useCartUiStore";
import { CartDrawer } from "@/components/shop/CartDrawer";
import { QuickViewModal } from "@/components/shop/QuickViewModal";
import { FloatingWhatsApp } from "@/components/layout/FloatingWhatsApp";

function ToastViewport() {
  const { toasts, dismissToast } = useCartUiStore();
  if (toasts.length === 0) return null;

  return (
    <div className="fixed right-4 top-20 z-50 flex w-80 max-w-[90vw] flex-col gap-2">
      {toasts.map((t) => (
        <div
          key={t.id}
          role="status"
          className={`flex items-start justify-between gap-3 rounded-xl border p-3.5 shadow-lg ${
            t.variant === "error"
              ? "border-[#801D35]/40 bg-[#FDF2F4] text-[#801D35]"
              : "border-[#0B3825]/25 bg-[#FCF9F2] text-[#202B23]"
          }`}
        >
          <div>
            <div className="text-sm font-semibold">{t.title}</div>
            {t.description && <div className="mt-0.5 text-xs opacity-85">{t.description}</div>}
          </div>
          <button type="button" onClick={() => dismissToast(t.id)} aria-label="Dismiss notification">
            <X className="h-4 w-4" />
          </button>
        </div>
      ))}
    </div>
  );
}

export function AppProviders({ children }: { children: React.ReactNode }) {
  const [queryClient] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: {
            staleTime: 60 * 1000,
            refetchOnWindowFocus: false,
          },
        },
      })
  );

  const hydrateSession = useAuthStore((s) => s.hydrateSession);
  useEffect(() => {
    hydrateSession();
  }, [hydrateSession]);

  return (
    <QueryClientProvider client={queryClient}>
      {children}
      <CartDrawer />
      <QuickViewModal />
      <FloatingWhatsApp />
      <ToastViewport />
    </QueryClientProvider>
  );
}
