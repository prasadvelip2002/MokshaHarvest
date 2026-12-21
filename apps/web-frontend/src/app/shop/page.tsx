import React, { Suspense } from "react";
import type { Metadata } from "next";
import { ShopCatalogueClient } from "@/components/shop/ShopCatalogueClient";

export const metadata: Metadata = {
  title: "Shop Natural Homemade Foods",
  description:
    "Shop Moksha Harvest homemade pickles, traditional Karnataka chutney powders, healthy powders, freeze-dried fruits, and Ragi Millets Malt.",
};

export default function ShopPage() {
  return (
    <Suspense fallback={<div className="mx-auto max-w-7xl p-10 text-sm text-[#68736B]">Loading products...</div>}>
      <ShopCatalogueClient />
    </Suspense>
  );
}
