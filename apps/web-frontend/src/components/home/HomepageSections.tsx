"use client";

import React, { useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { motion } from "framer-motion";
import {
  ArrowRight,
  Award,
  HeartHandshake,
  Leaf,
  MessageCircle,
  PackageCheck,
  Sparkles,
  Star,
  Truck,
  Utensils,
} from "lucide-react";
import { InstagramIcon } from "@/components/icons/BrandIcons";
import { useQuery } from "@tanstack/react-query";
import { storefrontApi } from "@/services/storefrontService";
import { ProductCard } from "@/components/shop/ProductCard";
import { buildWhatsAppLink } from "@/lib/utils";
import { useCartUiStore } from "@/stores/useCartUiStore";

const TRUST_ITEMS = [
  { icon: HeartHandshake, label: "Small-Batch Homemade" },
  { icon: Utensils, label: "Traditional Karnataka Recipes" },
  { icon: Truck, label: "Pan-India Delivery" },
  { icon: PackageCheck, label: "Bulk & Wholesale Ready" },
];

const SERVING_PAIRINGS = [
  { dish: "Steaming Idli", pairing: "Kadle Kobri Pudi" },
  { dish: "Crispy Dosa", pairing: "Flax Seed Pudi" },
  { dish: "Jolada Rotti", pairing: "Groundnut Pudi" },
  { dish: "Warm Rice", pairing: "Mango Pickle" },
];

type ShowcaseTab = "featured" | "best" | "essentials" | "freeze";

const SHOWCASE_TABS: { key: ShowcaseTab; label: string; href: string }[] = [
  { key: "featured", label: "Featured", href: "/shop" },
  { key: "best", label: "Best Sellers", href: "/shop?sortBy=popular" },
  { key: "essentials", label: "Healthy & Millets", href: "/shop/healthy-powders" },
  { key: "freeze", label: "Freeze-Dried", href: "/shop/freeze-dried-fruits" },
];

const INSTAGRAM_TILES = [
  "/images/banners/karnataka-flavours.jpg",
  "/images/products/mango-pickle-front.jpg",
  "/images/products/amla-powder-front.jpg",
  "/images/products/ragi-millets-malt-front.jpg",
];

export function HomepageClient() {
  const { pushToast } = useCartUiStore();
  const [activeTab, setActiveTab] = useState<ShowcaseTab>("featured");
  const [newsletterEmail, setNewsletterEmail] = useState("");
  const [newsletterName, setNewsletterName] = useState("");
  const [consentChecked, setConsentChecked] = useState(false);
  const [submittingNewsletter, setSubmittingNewsletter] = useState(false);

  const { data: categories } = useQuery({
    queryKey: ["categories"],
    queryFn: () => storefrontApi.getCategories(),
  });

  const { data: allProducts, isLoading: productsLoading } = useQuery({
    queryKey: ["homepage-products"],
    queryFn: () => storefrontApi.getProducts({ pageSize: 20, sortBy: "featured" }),
  });

  const { data: reviews } = useQuery({
    queryKey: ["homepage-reviews"],
    queryFn: async () => {
      const res = await fetch(
        `${process.env.NEXT_PUBLIC_API_BASE_URL || "http://localhost:5050"}/api/v1/reviews`
      );
      if (!res.ok) return [];
      const json = await res.json();
      return json.data ?? [];
    },
  });

  const products = allProducts?.items ?? [];
  const featuredProducts = products.filter((p) => p.isFeatured).slice(0, 4);
  const bestSellers = products.filter((p) => p.isBestSeller).slice(0, 4);
  const essentials = products
    .filter((p) => p.categorySlug === "healthy-powders" || p.categorySlug === "millets-and-malt")
    .slice(0, 4);
  const freezeDried = products.filter((p) => p.categorySlug === "freeze-dried-fruits");

  const activeProducts =
    activeTab === "best"
      ? bestSellers
      : activeTab === "essentials"
      ? essentials
      : activeTab === "freeze"
      ? freezeDried
      : featuredProducts;

  const activeTabMeta = SHOWCASE_TABS.find((t) => t.key === activeTab) ?? SHOWCASE_TABS[0];

  const handleNewsletterSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!consentChecked) {
      pushToast("Consent required", "Please confirm marketing consent before subscribing.", "error");
      return;
    }
    setSubmittingNewsletter(true);
    try {
      await storefrontApi.subscribeNewsletter({
        email: newsletterEmail,
        name: newsletterName || undefined,
        marketingConsentGiven: true,
      });
      pushToast("Subscribed!", "Thank you for joining the Moksha Harvest community.");
      setNewsletterEmail("");
      setNewsletterName("");
      setConsentChecked(false);
    } catch (err) {
      pushToast("Subscription failed", (err as Error).message, "error");
    } finally {
      setSubmittingNewsletter(false);
    }
  };

  return (
    <div className="bg-[#F8F3E7]">
      {/* 1. COMPACT EDITORIAL HERO + INLINE TRUST STRIP */}
      <section className="botanical-surface border-b border-[#E5DFD2]">
        <div className="mx-auto max-w-7xl px-4 pb-6 pt-7 sm:px-6 md:pt-10 lg:px-8">
          <div className="grid items-center gap-7 lg:grid-cols-12 lg:gap-10">
            <motion.div
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.45 }}
              className="lg:col-span-6"
            >
              <span className="inline-flex items-center gap-2 rounded-full border border-[#C89B3C]/50 bg-white/80 px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.16em] text-[#0B3825]">
                <Leaf className="h-3.5 w-3.5 text-[#71843C]" />
                Pure • Natural • Authentic
              </span>

              <h1 className="font-editorial mt-4 text-3xl font-bold leading-[1.12] tracking-tight text-[#0B3825] sm:text-5xl lg:text-[50px]">
                Rooted in Tradition.{" "}
                <span className="text-[#593822]">Made for Better Living.</span>
              </h1>

              <p className="mt-3.5 max-w-lg text-sm leading-relaxed text-[#68736B] sm:text-base">
                Homemade pickles, traditional Karnataka chutney powders, wholesome 15-grain ragi
                malt, natural plant powders, and crisp freeze-dried fruits.
              </p>

              <div className="mt-6 flex flex-wrap gap-3">
                <Link
                  href="/shop"
                  className="inline-flex items-center gap-2 rounded-xl bg-[#0B3825] px-6 py-3 text-sm font-semibold text-[#F8F3E7] shadow-sm transition hover:bg-[#07281A]"
                >
                  Shop Now <ArrowRight className="h-4 w-4" />
                </Link>
                <Link
                  href="#categories"
                  className="inline-flex items-center gap-2 rounded-xl border border-[#0B3825]/80 bg-white/70 px-6 py-3 text-sm font-semibold text-[#0B3825] transition hover:bg-[#0B3825]/5"
                >
                  Explore Categories
                </Link>
              </div>
            </motion.div>

            {/* Balanced 2x2 Mosaic */}
            <motion.div
              initial={{ opacity: 0, scale: 0.98 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ duration: 0.5 }}
              className="grid grid-cols-2 gap-3 lg:col-span-6"
            >
              {[
                {
                  href: "/products/mango-pickle",
                  src: "/images/products/mango-pickle-front.jpg",
                  alt: "Homemade Mango Pickle",
                  label: "Homemade Pickles",
                  priority: true,
                },
                {
                  href: "/products/groundnut-chutney-powder",
                  src: "/images/products/groundnut-chutney-powder-front.jpg",
                  alt: "Groundnut Chutney Powder",
                  label: "Chutney Pudis",
                  priority: false,
                },
                {
                  href: "/products/ragi-millets-malt",
                  src: "/images/products/ragi-millets-malt-front.jpg",
                  alt: "15-Grain Ragi Millets Malt",
                  label: "15-Grain Ragi Malt",
                  priority: false,
                },
                {
                  href: "/products/freeze-dried-strawberry-slices",
                  src: "/images/products/freeze-dried-strawberry-slices-front.jpg",
                  alt: "Freeze-Dried Strawberry Slices",
                  label: "Freeze-Dried Fruits",
                  priority: false,
                },
              ].map((tile) => (
                <Link
                  key={tile.href}
                  href={tile.href}
                  className="group relative aspect-[4/3.1] overflow-hidden rounded-2xl border border-[#E5DFD2] bg-white shadow-xs transition hover:border-[#C89B3C]"
                >
                  <Image
                    src={tile.src}
                    alt={tile.alt}
                    fill
                    priority={tile.priority}
                    sizes="(max-width: 1024px) 50vw, 25vw"
                    className="object-cover transition duration-500 group-hover:scale-105"
                  />
                  <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-[#0B3825]/70 via-[#0B3825]/15 to-transparent p-2.5 sm:p-3">
                    <span className="inline-block rounded-md bg-[#FCF9F2]/95 px-2.5 py-0.5 text-[11px] font-semibold text-[#0B3825] shadow-xs">
                      {tile.label}
                    </span>
                  </div>
                </Link>
              ))}
            </motion.div>
          </div>

          {/* Slim Integrated Trust Bar */}
          <div className="mt-7 grid grid-cols-2 gap-3 border-t border-[#E5DFD2] pt-5 sm:gap-4 lg:grid-cols-4">
            {TRUST_ITEMS.map(({ icon: Icon, label }) => (
              <div key={label} className="flex items-center gap-2.5 text-xs font-medium text-[#202B23]">
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#0B3825]/8 text-[#0B3825]">
                  <Icon className="h-4 w-4" />
                </span>
                <span>{label}</span>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 2. SHOP BY CATEGORY (Compact 5-tile strip) */}
      <section id="categories" className="mx-auto max-w-7xl px-4 py-9 sm:px-6 sm:py-11 lg:px-8">
        <div className="flex items-end justify-between gap-4">
          <div>
            <span className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[#71843C]">
              Five Collections
            </span>
            <h2 className="font-editorial mt-1 text-2xl font-bold text-[#0B3825] sm:text-3xl">
              Shop by Category
            </h2>
          </div>
          <Link
            href="/shop"
            className="inline-flex shrink-0 items-center gap-1 text-xs font-semibold text-[#0B3825] hover:underline sm:text-sm"
          >
            All Products <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>

        <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 lg:grid-cols-5">
          {(categories ?? []).map((cat) => (
            <Link
              key={cat.id}
              href={`/shop/${cat.slug}`}
              className="group overflow-hidden rounded-2xl border border-[#E5DFD2] bg-[#FCF9F2] transition hover:-translate-y-0.5 hover:border-[#C89B3C] hover:shadow-md"
            >
              <div className="relative aspect-[4/3] w-full overflow-hidden bg-[#F8F3E7]">
                <Image
                  src={cat.imageUrl}
                  alt={cat.name}
                  fill
                  sizes="(max-width: 640px) 50vw, (max-width: 1024px) 33vw, 20vw"
                  className="object-cover transition duration-500 group-hover:scale-105"
                />
                <span className="absolute right-2 top-2 rounded-full bg-[#FCF9F2]/92 px-2 py-0.5 text-[10px] font-semibold text-[#0B3825] shadow-xs">
                  {cat.productCount}
                </span>
              </div>
              <div className="px-3 py-2.5 sm:px-3.5 sm:py-3">
                <h3 className="font-editorial truncate text-sm font-bold text-[#0B3825] sm:text-base">
                  {cat.name}
                </h3>
              </div>
            </Link>
          ))}
        </div>
      </section>

      {/* 3. CURATED PRODUCTS (SINGLE TABBED SHOWCASE) */}
      <section className="border-y border-[#E5DFD2] bg-[#FCF9F2] py-9 sm:py-11">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col justify-between gap-4 md:flex-row md:items-end">
            <div>
              <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.18em] text-[#C89B3C]">
                <Sparkles className="h-3.5 w-3.5" /> Handpicked Range
              </span>
              <h2 className="font-editorial mt-1 text-2xl font-bold text-[#0B3825] sm:text-3xl">
                Explore Our Pantry
              </h2>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {SHOWCASE_TABS.map((tab) => {
                const isActive = tab.key === activeTab;
                return (
                  <button
                    key={tab.key}
                    type="button"
                    onClick={() => setActiveTab(tab.key)}
                    className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
                      isActive
                        ? "bg-[#0B3825] text-[#F8F3E7] shadow-xs"
                        : "border border-[#E5DFD2] bg-white text-[#202B23] hover:border-[#0B3825]"
                    }`}
                  >
                    {tab.label}
                  </button>
                );
              })}
            </div>
          </div>

          {productsLoading ? (
            <div className="mt-6 grid grid-cols-2 gap-3 sm:gap-5 lg:grid-cols-4">
              {[1, 2, 3, 4].map((n) => (
                <div key={n} className="h-72 animate-pulse rounded-xl bg-[#E5DFD2]/60 sm:h-80" />
              ))}
            </div>
          ) : (
            <div
              className={`mt-6 grid gap-3 sm:gap-5 ${
                activeTab === "freeze"
                  ? "grid-cols-2 lg:mx-auto lg:max-w-3xl"
                  : "grid-cols-2 lg:grid-cols-4"
              }`}
            >
              {activeProducts.map((product) => (
                <ProductCard key={product.id} product={product} />
              ))}
            </div>
          )}

          <div className="mt-6 text-center">
            <Link
              href={activeTabMeta.href}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#0B3825] bg-white px-5 py-2.5 text-xs font-semibold text-[#0B3825] transition hover:bg-[#0B3825] hover:text-[#F8F3E7] sm:text-sm"
            >
              View All {activeTabMeta.label === "Featured" ? "Products" : activeTabMeta.label}{" "}
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        </div>
      </section>

      {/* 4. HERITAGE STORY + KARNATAKA PAIRINGS */}
      <section className="bg-[#0B3825] text-[#F8F3E7]">
        <div className="mx-auto grid max-w-7xl items-center gap-8 px-4 py-10 sm:px-6 sm:py-12 lg:grid-cols-12 lg:px-8">
          <div className="relative aspect-[16/10] overflow-hidden rounded-2xl border border-[#C89B3C]/40 lg:col-span-5">
            <Image
              src="/images/banners/karnataka-flavours.jpg"
              alt="Traditional Karnataka home kitchen spread"
              fill
              sizes="(max-width: 1024px) 100vw, 42vw"
              className="object-cover"
            />
          </div>

          <div className="lg:col-span-7">
            <span className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[#C89B3C]">
              Our Story &amp; Heritage Pairings
            </span>
            <h2 className="font-editorial mt-1.5 text-2xl font-bold leading-snug sm:text-3xl">
              From Traditional Kitchens to Modern Homes
            </h2>
            <p className="mt-2.5 max-w-2xl text-sm leading-relaxed text-[#F8F3E7]/85">
              Every jar of pickle, roasted chutney powder, plant powder, and 15-grain millet malt
              is prepared in small batches with honest ingredients and authentic Karnataka craft.
            </p>

            <div className="mt-5 grid grid-cols-2 gap-2.5 sm:grid-cols-4">
              {SERVING_PAIRINGS.map((row) => (
                <div
                  key={row.dish}
                  className="rounded-xl border border-[#F8F3E7]/15 bg-white/5 px-3 py-2.5"
                >
                  <div className="font-editorial text-sm font-bold text-[#F8F3E7]">{row.dish}</div>
                  <div className="mt-0.5 text-[11px] text-[#C89B3C]">{row.pairing}</div>
                </div>
              ))}
            </div>

            <div className="mt-6 flex flex-wrap gap-3">
              <Link
                href="/about"
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#C89B3C] px-5 py-2.5 text-xs font-bold text-[#0B3825] transition hover:bg-[#d8ac4f] sm:text-sm"
              >
                Read Our Story <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                href="/shop/chutney-powders"
                className="inline-flex items-center gap-1.5 rounded-xl border border-[#F8F3E7]/35 px-5 py-2.5 text-xs font-semibold text-[#F8F3E7] transition hover:bg-white/10 sm:text-sm"
              >
                Shop Chutney Powders
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* 5. BULK ORDERS & CUSTOMER REVIEWS (COMPACT SPLIT) */}
      <section className="mx-auto max-w-7xl px-4 py-9 sm:px-6 sm:py-11 lg:px-8">
        <div className="grid gap-5 lg:grid-cols-12">
          {/* Bulk Orders Card */}
          <div className="flex flex-col justify-between rounded-2xl bg-[#593822] p-6 text-[#F8F3E7] sm:p-7 lg:col-span-7">
            <div>
              <span className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[#C89B3C]">
                Retail • Wholesale • Gifting
              </span>
              <h2 className="font-editorial mt-1.5 text-2xl font-bold sm:text-3xl">
                Bulk Orders Across India
              </h2>
              <p className="mt-2 max-w-xl text-sm leading-relaxed text-[#F8F3E7]/85">
                Supplying organic stores, festive hampers, events, and hospitality kitchens with
                custom pack sizes and wholesale pricing.
              </p>
            </div>
            <div className="mt-5 flex flex-wrap gap-3">
              <a
                href={buildWhatsAppLink(
                  "Hello Moksha Harvest! I would like to enquire about bulk orders for your products. Please share the available options and pricing."
                )}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 rounded-xl bg-[#C89B3C] px-5 py-2.5 text-xs font-bold text-[#0B3825] transition hover:bg-[#d8ac4f] sm:text-sm"
              >
                <MessageCircle className="h-4 w-4" /> WhatsApp Bulk Enquiry
              </a>
              <Link
                href="/bulk-orders"
                className="inline-flex items-center gap-2 rounded-xl border border-[#F8F3E7]/35 px-5 py-2.5 text-xs font-semibold text-[#F8F3E7] transition hover:bg-white/10 sm:text-sm"
              >
                Submit Bulk Form
              </Link>
            </div>
          </div>

          {/* Customer Reviews Card */}
          <div className="flex flex-col justify-center rounded-2xl border border-[#E5DFD2] bg-[#FCF9F2] p-6 sm:p-7 lg:col-span-5">
            <span className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[#71843C]">
              Verified Voices
            </span>
            <h2 className="font-editorial mt-1 text-2xl font-bold text-[#0B3825]">
              Customer Reviews
            </h2>

            {!reviews || reviews.length === 0 ? (
              <div className="mt-4 flex items-start gap-3 rounded-xl border border-dashed border-[#C89B3C]/60 bg-white p-4">
                <Award className="mt-0.5 h-6 w-6 shrink-0 text-[#C89B3C]" />
                <div>
                  <div className="font-editorial text-sm font-semibold text-[#0B3825]">
                    Authentic Reviews Coming Soon
                  </div>
                  <p className="mt-1 text-xs leading-relaxed text-[#68736B]">
                    We publish only verified customer reviews. Order your favourites and share your
                    experience on any product page.
                  </p>
                </div>
              </div>
            ) : (
              <div className="mt-4 space-y-3">
                {reviews
                  .slice(0, 2)
                  .map(
                    (r: {
                      id: string;
                      reviewerName: string;
                      rating: number;
                      title: string;
                      comment: string;
                      isVerifiedPurchase: boolean;
                    }) => (
                      <div key={r.id} className="rounded-xl border border-[#E5DFD2] bg-white p-3.5">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-editorial text-sm font-semibold text-[#0B3825]">
                            {r.title}
                          </span>
                          <span className="flex shrink-0 items-center gap-0.5 text-[#C89B3C]">
                            {Array.from({ length: r.rating }).map((_, idx) => (
                              <Star key={idx} className="h-3 w-3 fill-[#C89B3C]" />
                            ))}
                          </span>
                        </div>
                        <p className="mt-1 line-clamp-2 text-xs text-[#68736B]">{r.comment}</p>
                        <div className="mt-1.5 text-[11px] font-semibold text-[#202B23]">
                          {r.reviewerName} {r.isVerifiedPurchase ? "• Verified Buyer" : ""}
                        </div>
                      </div>
                    )
                  )}
              </div>
            )}
          </div>
        </div>
      </section>

      {/* 6. INSTAGRAM MINI-STRIP + NEWSLETTER */}
      <section className="border-t border-[#E5DFD2] bg-[#FCF9F2] py-9 sm:py-10">
        <div className="mx-auto grid max-w-7xl items-center gap-7 px-4 sm:px-6 lg:grid-cols-12 lg:px-8">
          {/* Instagram */}
          <div className="lg:col-span-5">
            <div className="flex items-center justify-between gap-3">
              <div>
                <span className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#71843C]">
                  Join Our Community
                </span>
                <h2 className="font-editorial text-xl font-bold text-[#0B3825]">
                  @moksha_harvest
                </h2>
              </div>
              <a
                href="https://www.instagram.com/moksha_harvest/"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#0B3825] px-3 py-1.5 text-xs font-semibold text-[#0B3825] hover:bg-[#0B3825]/5"
              >
                <InstagramIcon className="h-3.5 w-3.5" /> Follow
              </a>
            </div>
            <div className="mt-3.5 grid grid-cols-4 gap-2">
              {INSTAGRAM_TILES.map((src, idx) => (
                <a
                  key={src + idx}
                  href="https://www.instagram.com/moksha_harvest/"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="group relative aspect-square overflow-hidden rounded-xl border border-[#E5DFD2]"
                >
                  <Image
                    src={src}
                    alt={`Moksha Harvest on Instagram ${idx + 1}`}
                    fill
                    sizes="(max-width: 1024px) 22vw, 10vw"
                    className="object-cover transition duration-500 group-hover:scale-105"
                  />
                </a>
              ))}
            </div>
          </div>

          {/* Newsletter */}
          <div className="rounded-2xl border border-[#E5DFD2] bg-[#F8F3E7] p-5 sm:p-6 lg:col-span-7">
            <h2 className="font-editorial text-xl font-bold text-[#0B3825] sm:text-2xl">
              Stay Connected with Moksha Harvest
            </h2>
            <p className="mt-1 text-xs text-[#68736B] sm:text-sm">
              Seasonal harvest updates, traditional recipes, and new product launches.
            </p>
            <form onSubmit={handleNewsletterSubmit} className="mt-4 space-y-2.5">
              <div className="grid gap-2.5 sm:grid-cols-12">
                <input
                  type="text"
                  placeholder="Name (optional)"
                  value={newsletterName}
                  onChange={(e) => setNewsletterName(e.target.value)}
                  className="rounded-xl border border-[#E5DFD2] bg-white px-3.5 py-2.5 text-sm outline-none focus:border-[#0B3825] sm:col-span-4"
                />
                <input
                  type="email"
                  required
                  placeholder="Your email address"
                  value={newsletterEmail}
                  onChange={(e) => setNewsletterEmail(e.target.value)}
                  className="rounded-xl border border-[#E5DFD2] bg-white px-3.5 py-2.5 text-sm outline-none focus:border-[#0B3825] sm:col-span-5"
                />
                <button
                  type="submit"
                  disabled={submittingNewsletter}
                  className="inline-flex items-center justify-center rounded-xl bg-[#0B3825] px-4 py-2.5 text-sm font-semibold text-[#F8F3E7] transition hover:bg-[#07281A] disabled:opacity-60 sm:col-span-3"
                >
                  {submittingNewsletter ? "Joining..." : "Subscribe"}
                </button>
              </div>
              <label className="flex items-start gap-2 text-[11px] text-[#68736B]">
                <input
                  type="checkbox"
                  checked={consentChecked}
                  onChange={(e) => setConsentChecked(e.target.checked)}
                  className="mt-0.5 h-3.5 w-3.5 rounded border-[#E5DFD2] text-[#0B3825]"
                />
                <span>
                  I explicitly consent to receive product updates and promotional emails from Moksha
                  Harvest. You may unsubscribe at any time.
                </span>
              </label>
            </form>
          </div>
        </div>
      </section>
    </div>
  );
}
