import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function formatInr(amount: number): string {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: amount % 1 === 0 ? 0 : 2,
  }).format(amount);
}

export const WHATSAPP_NUMBER = process.env.NEXT_PUBLIC_WHATSAPP_NUMBER || "919482893969";

export function buildWhatsAppLink(message: string): string {
  const num = WHATSAPP_NUMBER.replace(/[^0-9]/g, "");
  return `https://wa.me/${num}?text=${encodeURIComponent(message)}`;
}

export function hasGuestToken(): boolean {
  if (typeof window === "undefined") return false;
  return Boolean(localStorage.getItem("mh_guest_token"));
}

export function getOrCreateGuestToken(): string {
  if (typeof window === "undefined") return "";
  const key = "mh_guest_token";
  let token = localStorage.getItem(key);
  if (!token) {
    token = crypto.randomUUID ? crypto.randomUUID() : `guest_${Date.now()}_${Math.random().toString(36).slice(2)}`;
    localStorage.setItem(key, token);
  }
  return token;
}

export function formatPackagingLabel(raw: string): string {
  switch (raw) {
    case "StandUpPouch":
      return "Resealable Stand-Up Pouch";
    case "GlassJar":
      return "Sealed Glass Jar";
    case "FoodGradeContainer":
      return "Food-Grade Container";
    case "GiftBox":
      return "Artisanal Gift Box";
    default:
      return raw;
  }
}
