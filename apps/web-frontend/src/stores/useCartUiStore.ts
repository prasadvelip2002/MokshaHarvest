"use client";

import { create } from "zustand";
import type { ProductSummary } from "@/types";

export interface ToastMessage {
  id: string;
  title: string;
  description?: string;
  variant?: "success" | "error" | "info";
}

interface CartUiState {
  isCartOpen: boolean;
  quickViewProduct: ProductSummary | null;
  quickViewVariantId: string | null;
  toasts: ToastMessage[];
  openCart: () => void;
  closeCart: () => void;
  openQuickView: (product: ProductSummary, variantId?: string) => void;
  closeQuickView: () => void;
  pushToast: (title: string, description?: string, variant?: ToastMessage["variant"]) => void;
  dismissToast: (id: string) => void;
}

export const useCartUiStore = create<CartUiState>((set) => ({
  isCartOpen: false,
  quickViewProduct: null,
  quickViewVariantId: null,
  toasts: [],
  openCart: () => set({ isCartOpen: true }),
  closeCart: () => set({ isCartOpen: false }),
  openQuickView: (product, variantId) =>
    set({ quickViewProduct: product, quickViewVariantId: variantId ?? null }),
  closeQuickView: () => set({ quickViewProduct: null, quickViewVariantId: null }),
  pushToast: (title, description, variant = "success") => {
    const id = `${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
    set((s) => ({ toasts: [...s.toasts, { id, title, description, variant }] }));
    setTimeout(() => {
      set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) }));
    }, 4000);
  },
  dismissToast: (id) => set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) })),
}));
