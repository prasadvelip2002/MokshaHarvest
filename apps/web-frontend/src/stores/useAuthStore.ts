"use client";

import { create } from "zustand";
import type { AuthSession } from "@/types";
import { apiClient, setAccessToken } from "@/lib/api";

interface AuthState {
  session: AuthSession | null;
  isHydrated: boolean;
  setSession: (session: AuthSession | null) => void;
  hydrateSession: () => Promise<void>;
  logout: () => Promise<void>;
}

export const useAuthStore = create<AuthState>((set) => ({
  session: null,
  isHydrated: false,
  setSession: (session) => {
    setAccessToken(session?.accessToken ?? null);
    set({ session, isHydrated: true });
  },
  hydrateSession: async () => {
    try {
      const res = await apiClient.post<{ success: boolean; data: AuthSession }>("/auth/refresh");
      if (res.data?.success && res.data.data) {
        setAccessToken(res.data.data.accessToken);
        set({ session: res.data.data, isHydrated: true });
        return;
      }
    } catch {
      // Guest user or expired refresh cookie
    }
    setAccessToken(null);
    set({ session: null, isHydrated: true });
  },
  logout: async () => {
    try {
      await apiClient.post("/auth/logout");
    } catch {
      // ignore network error on logout
    }
    setAccessToken(null);
    set({ session: null, isHydrated: true });
  },
}));
