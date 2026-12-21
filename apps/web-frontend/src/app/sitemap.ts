import type { MetadataRoute } from "next";

const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000";

const CATEGORY_SLUGS = [
  "pickles",
  "chutney-powders",
  "healthy-powders",
  "freeze-dried-fruits",
  "millets-and-malt",
];

const PRODUCT_SLUGS = [
  "mango-pickle",
  "lemon-pickle",
  "green-chilli-pickle",
  "red-chilli-pickle",
  "groundnut-chutney-powder",
  "flax-seed-chutney-powder",
  "kadle-kobri-chutney-powder",
  "niger-seeds-chutney-powder",
  "amla-powder",
  "moringa-powder",
  "tulsi-powder",
  "methi-powder",
  "papaya-pulp-powder",
  "carrot-powder",
  "beetroot-powder",
  "pomegranate-powder",
  "freeze-dried-strawberry-slices",
  "freeze-dried-jamoon-cubes",
  "ragi-millets-malt",
];

export default function sitemap(): MetadataRoute.Sitemap {
  const staticRoutes = [
    "",
    "/shop",
    "/about",
    "/contact",
    "/bulk-orders",
    "/track-order",
    "/faq",
    "/policies/shipping-policy",
    "/policies/return-and-refund-policy",
    "/policies/cancellation-policy",
    "/policies/privacy-policy",
    "/policies/terms-and-conditions",
  ].map((route) => ({
    url: `${SITE_URL}${route}`,
    lastModified: new Date(),
    changeFrequency: "weekly" as const,
    priority: route === "" ? 1.0 : 0.7,
  }));

  const categoryRoutes = CATEGORY_SLUGS.map((slug) => ({
    url: `${SITE_URL}/shop/${slug}`,
    lastModified: new Date(),
    changeFrequency: "weekly" as const,
    priority: 0.85,
  }));

  const productRoutes = PRODUCT_SLUGS.map((slug) => ({
    url: `${SITE_URL}/products/${slug}`,
    lastModified: new Date(),
    changeFrequency: "weekly" as const,
    priority: 0.9,
  }));

  return [...staticRoutes, ...categoryRoutes, ...productRoutes];
}
