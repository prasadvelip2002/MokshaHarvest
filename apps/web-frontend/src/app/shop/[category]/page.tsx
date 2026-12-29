import React, { Suspense } from "react";
import type { Metadata } from "next";
import { ShopCatalogueClient } from "@/components/shop/ShopCatalogueClient";
import { fetchServerCategories, fetchServerProducts } from "@/lib/serverCatalogue";

export const revalidate = 300;

const CATEGORY_TITLES: Record<string, string> = {
  pickles: "Homemade Pickles",
  "chutney-powders": "Traditional Chutney Powders",
  "healthy-powders": "Healthy Powders",
  "freeze-dried-fruits": "Freeze-Dried Fruits",
  "millets-and-malt": "Millets & Malt",
};

export async function generateMetadata({ params }: { params: Promise<{ category: string }> }): Promise<Metadata> {
  const { category } = await params;
  const title = CATEGORY_TITLES[category] || "Shop Category";
  return {
    title,
    description: `Explore Moksha Harvest ${title} — Pure • Natural • Authentic.`,
  };
}

export default async function CategoryShopPage({ params }: { params: Promise<{ category: string }> }) {
  const { category } = await params;
  const [initialCategories, initialProducts] = await Promise.all([
    fetchServerCategories(),
    fetchServerProducts({ categorySlug: category, pageSize: 12, sortBy: "featured" }),
  ]);

  return (
    <Suspense fallback={<div className="mx-auto max-w-7xl p-10 text-sm text-[#68736B]">Loading category...</div>}>
      <ShopCatalogueClient
        initialCategorySlug={category}
        initialCategories={initialCategories}
        initialProducts={initialProducts}
      />
    </Suspense>
  );
}
