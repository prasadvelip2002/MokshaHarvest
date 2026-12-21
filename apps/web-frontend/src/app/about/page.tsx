import React from "react";
import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { Leaf, HeartHandshake, Utensils } from "lucide-react";

export const metadata: Metadata = {
  title: "About Us",
  description: "Discover the story behind Moksha Harvest — Pure • Natural • Authentic homemade Indian food products.",
};

export default function AboutPage() {
  return (
    <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6 lg:px-8">
      <div className="grid items-center gap-10 lg:grid-cols-2">
        <div>
          <span className="text-xs font-semibold uppercase tracking-[0.18em] text-[#71843C]">
            Pure • Natural • Authentic
          </span>
          <h1 className="font-editorial mt-2 text-4xl font-bold text-[#0B3825]">
            From Traditional Kitchens to Modern Homes
          </h1>
          <p className="mt-4 leading-relaxed text-[#68736B]">
            Moksha Harvest brings honest, homemade Indian food essentials to everyday dining tables.
            Rooted in Karnataka’s rich culinary heritage, our collection spans homemade small-batch
            pickles, slow-roasted chutney powders, single-ingredient dried plant powders, crisp
            freeze-dried fruit snacks, and our signature 15-grain Ragi Millets Malt.
          </p>
          <p className="mt-3 leading-relaxed text-[#68736B]">
            We focus on clean ingredients, transparent labels, and traditional kitchen care—never
            relying on unverified claims. Every product label, weight, and batch specification is
            structured for clarity and accountability.
          </p>
          <div className="mt-6 flex gap-3">
            <Link href="/shop" className="rounded-xl bg-[#0B3825] px-6 py-3 text-sm font-semibold text-[#F8F3E7]">
              Explore Our Products
            </Link>
            <Link href="/bulk-orders" className="rounded-xl border border-[#0B3825] px-6 py-3 text-sm font-semibold text-[#0B3825]">
              Bulk Enquiries
            </Link>
          </div>
        </div>
        <div className="relative aspect-[4/3] overflow-hidden rounded-2xl border border-[#E5DFD2]">
          <Image src="/images/banners/karnataka-flavours.jpg" alt="Moksha Harvest traditional kitchen spread" fill className="object-cover" />
        </div>
      </div>

      <div className="mt-14 grid gap-6 md:grid-cols-3">
        {[
          { icon: HeartHandshake, title: "Made with Care", body: "Every batch is crafted with attention to aroma, texture, and cleanliness." },
          { icon: Utensils, title: "Authentic Flavours", body: "Inspired by everyday Karnataka meals—idli, dosa, chapati, rice, and ragi mudde." },
          { icon: Leaf, title: "Honest Ingredients", body: "Full ingredient transparency and clear allergen declarations on every product." },
        ].map((card) => {
          const Icon = card.icon;
          return (
            <div key={card.title} className="rounded-2xl border border-[#E5DFD2] bg-[#FCF9F2] p-6">
              <Icon className="h-6 w-6 text-[#0B3825]" />
              <h2 className="font-editorial mt-3 text-xl font-bold text-[#0B3825]">{card.title}</h2>
              <p className="mt-2 text-sm text-[#68736B]">{card.body}</p>
            </div>
          );
        })}
      </div>
    </div>
  );
}
