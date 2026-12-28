"use client";

import React from "react";
import Link from "next/link";
import Image from "next/image";
import { MessageCircle, ShieldCheck } from "lucide-react";
import { InstagramIcon } from "@/components/icons/BrandIcons";
import { usePublicSettings } from "@/hooks/useCartWishlist";
import { buildWhatsAppLink } from "@/lib/utils";

export function SiteFooter() {
  const { data: settings } = usePublicSettings();

  return (
    <footer className="border-t border-[#E5DFD2] bg-[#0B3825] pb-20 text-[#F8F3E7] lg:pb-10">
      <div className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
        <div className="grid gap-10 md:grid-cols-2 lg:grid-cols-4">
          {/* Brand Column */}
          <div>
            <div className="flex items-center gap-3">
              <div className="relative h-12 w-12 overflow-hidden rounded-full border border-[#C89B3C]">
                <Image
                  src="/images/brand/moksha-logo.jpg"
                  alt="Moksha Harvest"
                  fill
                  className="object-cover"
                />
              </div>
              <div>
                <h3 className="font-editorial text-xl font-bold tracking-wide text-[#F8F3E7]">
                  Moksha Harvest
                </h3>
                <p className="text-xs uppercase tracking-widest text-[#C89B3C]">
                  Pure • Natural • Authentic
                </p>
              </div>
            </div>
            <p className="mt-4 text-sm leading-relaxed text-[#F8F3E7]/80">
              Made with Care for Better Living. Small-batch homemade pickles, traditional Karnataka
              chutney powders, natural food powders, millets, and crisp freeze-dried fruits.
            </p>
            <div className="mt-5 flex flex-wrap gap-3">
              <a
                href={settings?.instagramUrl || "https://www.instagram.com/moksha_harvest/"}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#F8F3E7]/20 px-3 py-2 text-xs font-medium transition hover:border-[#C89B3C] hover:text-[#C89B3C]"
              >
                <InstagramIcon className="h-4 w-4" />
                {settings?.instagramHandle || "@moksha_harvest"}
              </a>
              <a
                href={buildWhatsAppLink("Hello Moksha Harvest! I have a question.")}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#F8F3E7]/20 px-3 py-2 text-xs font-medium transition hover:border-[#C89B3C] hover:text-[#C89B3C]"
              >
                <MessageCircle className="h-4 w-4" />
                {settings?.whatsAppNumber || "+91 9482893969"}
              </a>
            </div>
          </div>

          {/* Shop Categories */}
          <div>
            <h4 className="font-editorial text-base font-semibold text-[#C89B3C]">
              Shop Categories
            </h4>
            <ul className="mt-4 space-y-2.5 text-sm text-[#F8F3E7]/80">
              <li><Link href="/shop" className="hover:text-[#C89B3C]">All Products</Link></li>
              <li><Link href="/shop/pickles" className="hover:text-[#C89B3C]">Homemade Pickles</Link></li>
              <li><Link href="/shop/chutney-powders" className="hover:text-[#C89B3C]">Chutney Powders</Link></li>
              <li><Link href="/shop/healthy-powders" className="hover:text-[#C89B3C]">Healthy Powders</Link></li>
              <li><Link href="/shop/freeze-dried-fruits" className="hover:text-[#C89B3C]">Freeze-Dried Fruits</Link></li>
              <li><Link href="/shop/millets-and-malt" className="hover:text-[#C89B3C]">Millets &amp; Malt</Link></li>
            </ul>
          </div>

          {/* Company & Orders */}
          <div>
            <h4 className="font-editorial text-base font-semibold text-[#C89B3C]">
              Customer Care
            </h4>
            <ul className="mt-4 space-y-2.5 text-sm text-[#F8F3E7]/80">
              <li><Link href="/about" className="hover:text-[#C89B3C]">About Us</Link></li>
              <li><Link href="/contact" className="hover:text-[#C89B3C]">Contact Us</Link></li>
              <li><Link href="/bulk-orders" className="hover:text-[#C89B3C]">Bulk &amp; Wholesale Orders</Link></li>
              <li><Link href="/orders" className="hover:text-[#C89B3C]">My Orders</Link></li>
              <li><Link href="/track-order" className="hover:text-[#C89B3C]">Track Your Order</Link></li>
              <li><Link href="/faq" className="hover:text-[#C89B3C]">FAQs</Link></li>
              <li><Link href="/account" className="hover:text-[#C89B3C]">My Account</Link></li>
            </ul>
          </div>

          {/* Policies & Compliance */}
          <div>
            <h4 className="font-editorial text-base font-semibold text-[#C89B3C]">
              Policies &amp; Business Info
            </h4>
            <ul className="mt-4 space-y-2.5 text-sm text-[#F8F3E7]/80">
              <li><Link href="/policies/shipping-policy" className="hover:text-[#C89B3C]">Shipping Policy</Link></li>
              <li><Link href="/policies/return-and-refund-policy" className="hover:text-[#C89B3C]">Return &amp; Refund Policy</Link></li>
              <li><Link href="/policies/cancellation-policy" className="hover:text-[#C89B3C]">Cancellation Policy</Link></li>
              <li><Link href="/policies/privacy-policy" className="hover:text-[#C89B3C]">Privacy Policy</Link></li>
              <li><Link href="/policies/terms-and-conditions" className="hover:text-[#C89B3C]">Terms &amp; Conditions</Link></li>
            </ul>

            <div className="mt-5 rounded-xl border border-[#F8F3E7]/15 bg-white/5 p-3 text-xs text-[#F8F3E7]/75">
              {settings?.fssaiLicenseNumber && (
                <div>FSSAI Lic. No.: {settings.fssaiLicenseNumber}</div>
              )}
              {settings?.gstin && <div>GSTIN: {settings.gstin}</div>}
              {settings?.businessAddress && <div>{settings.businessAddress}</div>}
              {settings?.supportEmail && <div>Email: {settings.supportEmail}</div>}
              {!settings?.fssaiLicenseNumber && !settings?.businessAddress && (
                <div>Business, FSSAI &amp; GST details are configurable in Admin Settings.</div>
              )}
            </div>
          </div>
        </div>

        <div className="mt-12 flex flex-col items-center justify-between gap-4 border-t border-[#F8F3E7]/15 pt-6 text-xs text-[#F8F3E7]/70 md:flex-row">
          <p>© {new Date().getFullYear()} Moksha Harvest. All rights reserved.</p>
          <div className="flex flex-wrap items-center gap-3">
            <span className="inline-flex items-center gap-1 rounded-md border border-[#F8F3E7]/20 px-2.5 py-1">
              <ShieldCheck className="h-3.5 w-3.5 text-[#C89B3C]" />
              Razorpay Secured
            </span>
            <span className="rounded-md border border-[#F8F3E7]/20 px-2.5 py-1">UPI</span>
            <span className="rounded-md border border-[#F8F3E7]/20 px-2.5 py-1">Cards</span>
            <span className="rounded-md border border-[#F8F3E7]/20 px-2.5 py-1">NetBanking</span>
            <span className="rounded-md border border-[#F8F3E7]/20 px-2.5 py-1">COD</span>
          </div>
        </div>
      </div>
    </footer>
  );
}
