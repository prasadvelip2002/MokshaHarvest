import React from "react";
import type { Metadata } from "next";
import { fetchServerProductBySlug } from "@/lib/serverCatalogue";
import { ProductDetailClient } from "./ProductDetailClient";

export const revalidate = 300;

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const product = await fetchServerProductBySlug(slug);
  if (!product) {
    return {
      title: "Product Details",
      description: "Pure • Natural • Authentic homemade foods from Moksha Harvest.",
    };
  }

  const primaryImage =
    product.images.find((i) => i.isPrimary)?.imageUrl ?? product.images[0]?.imageUrl;

  return {
    title: product.metaTitle || product.name,
    description: product.metaDescription || product.shortDescription,
    openGraph: {
      title: product.metaTitle || product.name,
      description: product.metaDescription || product.shortDescription,
      images: primaryImage ? [primaryImage] : undefined,
    },
  };
}

export default async function ProductDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const initialProduct = await fetchServerProductBySlug(slug);
  return <ProductDetailClient slug={slug} initialProduct={initialProduct} />;
}
