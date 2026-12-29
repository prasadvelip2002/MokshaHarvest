import React from "react";
import { HomepageClient } from "@/components/home/HomepageSections";
import {
  fetchServerCategories,
  fetchServerProducts,
  fetchServerReviews,
} from "@/lib/serverCatalogue";

export const revalidate = 300;

export default async function HomePage() {
  const [initialCategories, initialProducts, initialReviews] = await Promise.all([
    fetchServerCategories(),
    fetchServerProducts({ pageSize: 20, sortBy: "featured" }),
    fetchServerReviews(),
  ]);

  return (
    <HomepageClient
      initialCategories={initialCategories}
      initialProducts={initialProducts}
      initialReviews={initialReviews}
    />
  );
}
