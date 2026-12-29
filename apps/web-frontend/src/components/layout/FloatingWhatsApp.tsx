"use client";

import React from "react";
import { usePathname } from "next/navigation";
import { MessageCircle } from "lucide-react";
import { buildWhatsAppLink } from "@/lib/utils";

export function FloatingWhatsApp() {
  const pathname = usePathname();
  if (pathname?.startsWith("/admin") || pathname?.startsWith("/products/")) return null;

  const url = buildWhatsAppLink(
    "Hello Moksha Harvest! I would like to know more about your homemade food products."
  );

  return (
    <a
      href={url}
      target="_blank"
      rel="noopener noreferrer"
      aria-label="Chat with Moksha Harvest on WhatsApp"
      title="WhatsApp Us"
      className="no-print fixed bottom-20 right-3 z-30 inline-flex h-12 w-12 items-center justify-center rounded-full bg-[#0B3825] text-[#F8F3E7] shadow-lg ring-2 ring-[#C89B3C]/60 transition hover:scale-105 hover:bg-[#07281A] md:bottom-5 md:right-5"
    >
      <MessageCircle className="h-5 w-5 text-[#C89B3C]" />
    </a>
  );
}
