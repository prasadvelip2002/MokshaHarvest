"use client";

import React from "react";
import { usePathname } from "next/navigation";
import { MessageCircle } from "lucide-react";
import { buildWhatsAppLink } from "@/lib/utils";

export function FloatingWhatsApp() {
  const pathname = usePathname();
  if (pathname?.startsWith("/admin")) return null;

  const url = buildWhatsAppLink(
    "Hello Moksha Harvest! I would like to know more about your homemade food products."
  );

  return (
    <a
      href={url}
      target="_blank"
      rel="noopener noreferrer"
      aria-label="Chat with Moksha Harvest on WhatsApp"
      className="no-print fixed bottom-20 right-4 z-30 inline-flex items-center gap-2 rounded-full bg-[#0B3825] px-4 py-3 text-sm font-semibold text-[#F8F3E7] shadow-lg ring-2 ring-[#C89B3C]/60 transition hover:scale-105 hover:bg-[#07281A] md:bottom-6 md:right-6"
    >
      <MessageCircle className="h-5 w-5 text-[#C89B3C]" />
      <span className="hidden sm:inline">WhatsApp Us</span>
    </a>
  );
}
