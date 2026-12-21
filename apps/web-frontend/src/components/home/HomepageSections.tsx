"use client";

import React, { useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { motion } from "framer-motion";
import {
  ArrowRight,
  Award,
  CheckCircle2,
  HeartHandshake,
  Leaf,
  MessageCircle,
  PackageCheck,
  Sparkles,
  Star,
  Utensils,
} from "lucide-react";
import { InstagramIcon } from "@/components/icons/BrandIcons";
import { useQuery } from "@tanstack/react-query";
import { storefrontApi } from "@/services/storefrontService";
import { ProductCard } from "@/components/shop/ProductCard";
import { buildWhatsAppLink } from "@/lib/utils";
import { useCartUiStore } from "@/stores/useCartUiStore";

const BRAND_HIGHLIGHTS = [
  {
    icon: HeartHandshake,
    title: "Homemade Goodness",
    desc: "Prepared in small batches with the warmth and care of a traditional kitchen.",
  },
  {
    icon: Utensils,
    title: "Traditional Recipes",
    desc: "Authentic Karnataka spice proportions handed down across generations.",
  },
  {
    icon: Leaf,
    title: "Carefully Selected Ingredients",
    desc: "Whole spices, millets, pulses, and produce chosen for natural flavour.",
  },
  {
    icon: Sparkles,
    title: "Made with Care",
    desc: "Clean processing and resealable packaging to protect freshness.",
  },
  {
    icon: PackageCheck,
    title: "Bulk Orders Available",
    desc: "Wholesale, hospitality, festive hampers, and corporate supply on enquiry.",
  },
];

const SERVING_PAIRINGS = [
  { dish: "Steaming Idli", pairing: "Kadle Kobri or Groundnut Chutney Powder + Ghee" },
  { dish: "Crispy Dosa", pairing: "Flax Seed Chutney Powder & Mango Pickle" },
  { dish: "Soft Chapati & Jolada Rotti", pairing: "Groundnut Pudi & Red Chilli Pickle" },
  { dish: "Warm Steamed Rice", pairing: "Mango or Lemon Pickle with a spoon of ghee" },
  { dish: "Traditional Ragi Mudde", pairing: "Niger Seeds (Gurellu) Chutney Powder & Green Chilli Pickle" },
];

export function HomepageClient() {
  const { pushToast } = useCartUiStore();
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
  const featuredProducts = products.filter((p) => p.isFeatured).slice(0, 8);
  const bestSellers = products.filter((p) => p.isBestSeller).slice(0, 4);
  const freezeDried = products.filter((p) => p.categorySlug === "freeze-dried-fruits");
  const essentials = products.filter(
    (p) => p.categorySlug === "healthy-powders" || p.categorySlug === "millets-and-malt"
  ).slice(0, 4);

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
      {/* 1. PREMIUM HERO BANNER */}
      <section className="botanical-surface relative overflow-hidden border-b border-[#E5DFD2]">
        <div className="mx-auto grid max-w-7xl items-center gap-8 px-4 py-8 sm:px-6 md:py-12 lg:grid-cols-12 lg:gap-10 lg:px-8 lg:py-14">
          <motion.div
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5 }}
            className="lg:col-span-6"
          >
            <span className="inline-flex items-center gap-2 rounded-full border border-[#C89B3C]/50 bg-[#FCF9F2] px-3.5 py-1 text-xs font-semibold uppercase tracking-[0.16em] text-[#0B3825]">
              <Leaf className="h-3.5 w-3.5 text-[#71843C]" />
              Pure • Natural • Authentic
            </span>

            <h1 className="font-editorial mt-5 text-4xl font-bold leading-[1.12] tracking-tight text-[#0B3825] sm:text-5xl lg:text-[56px]">
              Rooted in Tradition.{" "}
              <span className="text-[#593822]">Made for Better Living.</span>
            </h1>

            <p className="mt-5 max-w-xl text-base leading-relaxed text-[#68736B] sm:text-lg">
              Discover the goodness of homemade pickles, traditional chutney powders, wholesome
              millets and naturally delicious freeze-dried fruits.
            </p>

            <div className="mt-8 flex flex-wrap gap-3.5">
              <Link
                href="/shop"
                className="inline-flex items-center gap-2 rounded-xl bg-[#0B3825] px-7 py-3.5 text-sm font-semibold text-[#F8F3E7] shadow-md transition hover:bg-[#07281A]"
              >
                Shop Now <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                href="#categories"
                className="inline-flex items-center gap-2 rounded-xl border border-[#0B3825] bg-[#FCF9F2] px-7 py-3.5 text-sm font-semibold text-[#0B3825] transition hover:bg-[#0B3825]/5"
              >
                Explore Our Products
              </Link>
            </div>

            <div className="mt-8 flex flex-wrap items-center gap-6 border-t border-[#E5DFD2] pt-6 text-xs font-medium text-[#68736B]">
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2 className="h-4 w-4 text-[#71843C]" /> 19 Authentic Products
              </span>
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2 className="h-4 w-4 text-[#71843C]" /> Pan-India Delivery
              </span>
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2 className="h-4 w-4 text-[#71843C]" /> Bulk &amp; Wholesale Ready
              </span>
            </div>
          </motion.div>

          {/* Editorial Product Arrangement */}
          <motion.div
            initial={{ opacity: 0, scale: 0.98 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.6 }}
            className="grid grid-cols-2 gap-4 lg:col-span-6"
          >
            <div className="space-y-4">
              <Link
                href="/products/mango-pickle"
                className="group relative block aspect-[4/4.2] overflow-hidden rounded-2xl border border-[#E5DFD2] bg-white shadow-sm"
              >
                <Image
                  src="/images/products/mango-pickle-front.jpg"
                  alt="Moksha Harvest Homemade Mango Pickle Jar"
                  fill
                  priority
                  className="object-cover transition duration-500 group-hover:scale-105"
                />
                <span className="absolute bottom-3 left-3 rounded-lg bg-[#FCF9F2]/95 px-3 py-1 text-xs font-semibold text-[#0B3825] shadow-xs">
                  Homemade Pickles
                </span>
              </Link>
              <Link
                href="/products/ragi-millets-malt"
                className="group relative block aspect-[4/3.4] overflow-hidden rounded-2xl border border-[#E5DFD2] bg-white shadow-sm"
              >
                <Image
                  src="/images/products/ragi-millets-malt-front.jpg"
                  alt="Moksha Harvest 15-Grain Ragi Millets Malt"
                  fill
                  className="object-cover transition duration-500 group-hover:scale-105"
                />
                <span className="absolute bottom-3 left-3 rounded-lg bg-[#FCF9F2]/95 px-3 py-1 text-xs font-semibold text-[#0B3825] shadow-xs">
                  15-Grain Ragi Malt
                </span>
              </Link>
            </div>
            <div className="mt-6 space-y-4">
              <Link
                href="/products/groundnut-chutney-powder"
                className="group relative block aspect-[4/3.4] overflow-hidden rounded-2xl border border-[#E5DFD2] bg-white shadow-sm"
              >
                <Image
                  src="/images/products/groundnut-chutney-powder-front.jpg"
                  alt="Moksha Harvest Groundnut Chutney Powder Pouch"
                  fill
                  className="object-cover transition duration-500 group-hover:scale-105"
                />
                <span className="absolute bottom-3 left-3 rounded-lg bg-[#FCF9F2]/95 px-3 py-1 text-xs font-semibold text-[#0B3825] shadow-xs">
                  Karnataka Chutney Pudis
                </span>
              </Link>
              <Link
                href="/products/freeze-dried-strawberry-slices"
                className="group relative block aspect-[4/4.2] overflow-hidden rounded-2xl border border-[#E5DFD2] bg-white shadow-sm"
              >
                <Image
                  src="/images/products/freeze-dried-strawberry-slices-front.jpg"
                  alt="Moksha Harvest Freeze-Dried Strawberry Slices"
                  fill
                  className="object-cover transition duration-500 group-hover:scale-105"
                />
                <span className="absolute bottom-3 left-3 rounded-lg bg-[#FCF9F2]/95 px-3 py-1 text-xs font-semibold text-[#0B3825] shadow-xs">
                  Freeze-Dried Fruits
                </span>
              </Link>
            </div>
          </motion.div>
        </div>
      </section>

      {/* 2. BRAND HIGHLIGHTS */}
      <section className="border-b border-[#E5DFD2] bg-[#FCF9F2] py-10">
        <div className="mx-auto grid max-w-7xl gap-6 px-4 sm:grid-cols-2 sm:px-6 lg:grid-cols-5 lg:px-8">
          {BRAND_HIGHLIGHTS.map((item) => {
            const Icon = item.icon;
            return (
              <div key={item.title} className="flex items-start gap-3.5">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#0B3825]/8 text-[#0B3825]">
                  <Icon className="h-5 w-5" />
                </div>
                <div>
                  <h2 className="font-editorial text-sm font-bold text-[#0B3825]">{item.title}</h2>
                  <p className="mt-1 text-xs leading-relaxed text-[#68736B]">{item.desc}</p>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* 3. SHOP BY CATEGORY */}
      <section id="categories" className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <div>
            <span className="text-xs font-semibold uppercase tracking-[0.18em] text-[#71843C]">
              Our Five Collections
            </span>
            <h2 className="font-editorial mt-2 text-3xl font-bold text-[#0B3825] sm:text-4xl">
              Shop by Category
            </h2>
          </div>
          <Link
            href="/shop"
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#0B3825] hover:underline"
          >
            Explore All Categories <ArrowRight className="h-4 w-4" />
          </Link>
        </div>

        <div className="mt-8 grid grid-cols-2 gap-3 sm:gap-5 lg:grid-cols-5">
          {(categories ?? []).map((cat) => (
            <Link
              key={cat.id}
              href={`/shop/${cat.slug}`}
              className="group overflow-hidden rounded-2xl border border-[#E5DFD2] bg-[#FCF9F2] transition duration-300 hover:-translate-y-1 hover:border-[#C89B3C] hover:shadow-lg"
            >
              <div className="relative aspect-square w-full overflow-hidden bg-[#F8F3E7]">
                <Image
                  src={cat.imageUrl}
                  alt={cat.name}
                  fill
                  className="object-cover transition duration-500 group-hover:scale-105"
                />
              </div>
              <div className="p-4">
                <h3 className="font-editorial text-lg font-bold text-[#0B3825]">{cat.name}</h3>
                <p className="mt-1 text-xs text-[#68736B]">{cat.productCount} authentic items</p>
              </div>
            </Link>
          ))}
        </div>
      </section>

      {/* 4. FEATURED PRODUCTS */}
      <section className="border-y border-[#E5DFD2] bg-[#FCF9F2] py-16">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
            <div>
              <span className="text-xs font-semibold uppercase tracking-[0.18em] text-[#C89B3C]">
                Handpicked Favourites
              </span>
              <h2 className="font-editorial mt-2 text-3xl font-bold text-[#0B3825] sm:text-4xl">
                Featured Products
              </h2>
            </div>
            <Link href="/shop" className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#0B3825] hover:underline">
              View Full Catalogue <ArrowRight className="h-4 w-4" />
            </Link>
          </div>

          {productsLoading ? (
            <div className="mt-8 grid grid-cols-2 gap-3 sm:gap-6 lg:grid-cols-4">
              {[1, 2, 3, 4].map((n) => (
                <div key={n} className="h-72 animate-pulse rounded-xl bg-[#E5DFD2]/60 sm:h-96" />
              ))}
            </div>
          ) : (
            <div className="mt-8 grid grid-cols-2 gap-3 sm:gap-6 lg:grid-cols-4">
              {featuredProducts.map((product) => (
                <ProductCard key={product.id} product={product} />
              ))}
            </div>
          )}
        </div>
      </section>

      {/* 5. BEST SELLERS */}
      <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <div>
            <span className="text-xs font-semibold uppercase tracking-[0.18em] text-[#801D35]">
              Customer Favourites
            </span>
            <h2 className="font-editorial mt-2 text-3xl font-bold text-[#0B3825] sm:text-4xl">
              Best Sellers
            </h2>
          </div>
          <Link href="/shop?sortBy=popular" className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#0B3825] hover:underline">
            Shop Best Sellers <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
        <div className="mt-8 grid grid-cols-2 gap-3 sm:gap-6 lg:grid-cols-4">
          {bestSellers.map((product) => (
            <ProductCard key={product.id} product={product} />
          ))}
        </div>
      </section>

      {/* 6. BRAND STORY */}
      <section className="border-y border-[#E5DFD2] bg-[#0B3825] text-[#F8F3E7]">
        <div className="mx-auto grid max-w-7xl items-center gap-10 px-4 py-16 sm:px-6 lg:grid-cols-2 lg:px-8">
          <div className="relative aspect-[16/11] overflow-hidden rounded-2xl border border-[#C89B3C]/40">
            <Image
              src="/images/banners/karnataka-flavours.jpg"
              alt="Traditional Karnataka home kitchen spread"
              fill
              className="object-cover"
            />
          </div>
          <div>
            <span className="text-xs font-semibold uppercase tracking-[0.18em] text-[#C89B3C]">
              Our Philosophy
            </span>
            <h2 className="font-editorial mt-2 text-3xl font-bold leading-snug sm:text-4xl">
              From Traditional Kitchens to Modern Homes
            </h2>
            <p className="mt-4 leading-relaxed text-[#F8F3E7]/85">
              Moksha Harvest was created with a simple purpose: preserving the honest tastes of
              homemade Indian kitchens for busy modern households. Every jar of pickle, roasted
              chutney powder, single-ingredient plant powder, and 15-grain millet malt is prepared
              with care, clean ingredients, and respect for traditional culinary craft.
            </p>
            <p className="mt-3 text-sm text-[#C89B3C]">
              Made with Care for Better Living — Pure • Natural • Authentic.
            </p>
            <Link
              href="/about"
              className="mt-7 inline-flex items-center gap-2 rounded-xl bg-[#C89B3C] px-6 py-3 text-sm font-bold text-[#0B3825] transition hover:bg-[#d8ac4f]"
            >
              Read Our Story <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        </div>
      </section>

      {/* 7. TRADITIONAL KARNATAKA FLAVOURS */}
      <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
        <div className="grid items-center gap-10 lg:grid-cols-12">
          <div className="lg:col-span-6">
            <span className="text-xs font-semibold uppercase tracking-[0.18em] text-[#593822]">
              Heritage Pairings
            </span>
            <h2 className="font-editorial mt-2 text-3xl font-bold text-[#0B3825] sm:text-4xl">
              Traditional Karnataka Flavours
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-[#68736B]">
              Elevate everyday home meals with our roasted chutney powders and homemade pickles—crafted
              for authentic pairings across Karnataka and Indian dining tables.
            </p>
            <div className="mt-6 space-y-3">
              {SERVING_PAIRINGS.map((row) => (
                <div
                  key={row.dish}
                  className="flex flex-col justify-between rounded-xl border border-[#E5DFD2] bg-[#FCF9F2] px-4 py-3 sm:flex-row sm:items-center"
                >
                  <span className="font-editorial text-base font-bold text-[#0B3825]">{row.dish}</span>
                  <span className="text-xs text-[#68736B] sm:text-right">{row.pairing}</span>
                </div>
              ))}
            </div>
            <div className="mt-6 flex gap-3">
              <Link
                href="/shop/chutney-powders"
                className="rounded-xl bg-[#0B3825] px-5 py-2.5 text-sm font-semibold text-[#F8F3E7]"
              >
                Shop Chutney Powders
              </Link>
              <Link
                href="/shop/pickles"
                className="rounded-xl border border-[#0B3825] px-5 py-2.5 text-sm font-semibold text-[#0B3825]"
              >
                Shop Pickles
              </Link>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4 lg:col-span-6">
            <Link href="/products/groundnut-chutney-powder" className="relative aspect-square overflow-hidden rounded-2xl border border-[#E5DFD2] bg-white">
              <Image src="/images/products/groundnut-chutney-powder-front.jpg" alt="Groundnut Chutney Powder" fill className="object-cover" />
            </Link>
            <Link href="/products/flax-seed-chutney-powder" className="relative aspect-square overflow-hidden rounded-2xl border border-[#E5DFD2] bg-white">
              <Image src="/images/products/flax-seed-chutney-powder-front.jpg" alt="Flax Seed Chutney Powder" fill className="object-cover" />
            </Link>
            <Link href="/products/kadle-kobri-chutney-powder" className="relative aspect-square overflow-hidden rounded-2xl border border-[#E5DFD2] bg-white">
              <Image src="/images/products/kadle-kobri-chutney-powder-front.jpg" alt="Kadle Kobri Chutney Powder" fill className="object-cover" />
            </Link>
            <Link href="/products/niger-seeds-chutney-powder" className="relative aspect-square overflow-hidden rounded-2xl border border-[#E5DFD2] bg-white">
              <Image src="/images/products/niger-seeds-chutney-powder-front.jpg" alt="Niger Seeds Chutney Powder" fill className="object-cover" />
            </Link>
          </div>
        </div>
      </section>

      {/* 8. EVERYDAY FOOD ESSENTIALS */}
      <section className="border-y border-[#E5DFD2] bg-[#FCF9F2] py-16">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
            <div>
              <span className="text-xs font-semibold uppercase tracking-[0.18em] text-[#71843C]">
                Everyday Kitchen Staples
              </span>
              <h2 className="font-editorial mt-2 text-3xl font-bold text-[#0B3825] sm:text-4xl">
                Everyday Food Essentials
              </h2>
              <p className="mt-2 max-w-2xl text-sm text-[#68736B]">
                Stir into warm milk, smoothies, dosa batters, soups, or rotis—natural plant powders
                and our 15-grain Ragi Millets Malt made for daily home cooking.
              </p>
            </div>
            <Link href="/shop/healthy-powders" className="text-sm font-semibold text-[#0B3825] hover:underline">
              Explore All Powders &amp; Millets →
            </Link>
          </div>
          <div className="mt-8 grid grid-cols-2 gap-3 sm:gap-6 lg:grid-cols-4">
            {essentials.map((product) => (
              <ProductCard key={product.id} product={product} />
            ))}
          </div>
        </div>
      </section>

      {/* 9. FREEZE-DRIED FRUIT COLLECTION */}
      <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
        <div className="rounded-3xl border border-[#801D35]/20 bg-gradient-to-br from-[#FCF9F2] via-[#F8F3E7] to-[#F4E6E8] p-6 sm:p-10">
          <div className="grid items-center gap-8 lg:grid-cols-12">
            <div className="lg:col-span-5">
              <span className="inline-block rounded-full bg-[#801D35] px-3 py-1 text-xs font-semibold uppercase tracking-wider text-white">
                Freeze-Dried Collection
              </span>
              <h2 className="font-editorial mt-3 text-3xl font-bold text-[#0B3825] sm:text-4xl">
                Crisp Strawberry Slices &amp; Jamoon Cubes
              </h2>
              <p className="mt-3 text-sm leading-relaxed text-[#68736B]">
                Real fruit crunch packed in convenient resealable snack pouches—enjoy straight from
                the pack or sprinkle over bowls, yogurt, and desserts.
              </p>
              <Link
                href="/shop/freeze-dried-fruits"
                className="mt-6 inline-flex items-center gap-2 rounded-xl bg-[#801D35] px-6 py-3 text-sm font-semibold text-white transition hover:bg-[#661529]"
              >
                Explore Freeze-Dried Fruits <ArrowRight className="h-4 w-4" />
              </Link>
            </div>
            <div className="grid grid-cols-2 gap-3 sm:gap-6 lg:col-span-7">
              {freezeDried.map((product) => (
                <ProductCard key={product.id} product={product} />
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* 10. BULK ORDERS BANNER */}
      <section className="bg-[#593822] text-[#F8F3E7]">
        <div className="mx-auto flex max-w-7xl flex-col items-start justify-between gap-8 px-4 py-14 sm:px-6 lg:flex-row lg:items-center lg:px-8">
          <div className="max-w-2xl">
            <span className="text-xs font-semibold uppercase tracking-[0.18em] text-[#C89B3C]">
              Retail • Wholesale • Gifting
            </span>
            <h2 className="font-editorial mt-2 text-3xl font-bold sm:text-4xl">
              Bulk Orders Available Across India
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-[#F8F3E7]/85">
              Supplying organic stores, supermarkets, corporate festive hampers, events, and
              hospitality kitchens. Connect with us for wholesale pricing and custom pack quantities.
            </p>
          </div>
          <div className="flex flex-wrap gap-3">
            <a
              href={buildWhatsAppLink(
                "Hello Moksha Harvest! I would like to enquire about bulk orders for your products. Please share the available options and pricing."
              )}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 rounded-xl bg-[#C89B3C] px-6 py-3.5 text-sm font-bold text-[#0B3825] transition hover:bg-[#d8ac4f]"
            >
              <MessageCircle className="h-4 w-4" /> WhatsApp Bulk Enquiry
            </a>
            <Link
              href="/bulk-orders"
              className="inline-flex items-center gap-2 rounded-xl border border-[#F8F3E7]/40 px-6 py-3.5 text-sm font-semibold text-[#F8F3E7] hover:bg-white/10"
            >
              Submit Bulk Form
            </Link>
          </div>
        </div>
      </section>

      {/* 11. CUSTOMER REVIEWS (GENUINE ONLY) */}
      <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
        <div className="text-center">
          <span className="text-xs font-semibold uppercase tracking-[0.18em] text-[#71843C]">
            Verified Voices
          </span>
          <h2 className="font-editorial mt-2 text-3xl font-bold text-[#0B3825] sm:text-4xl">
            Customer Reviews
          </h2>
        </div>

        {!reviews || reviews.length === 0 ? (
          <div className="mx-auto mt-8 max-w-2xl rounded-2xl border border-dashed border-[#C89B3C]/60 bg-[#FCF9F2] p-8 text-center">
            <Award className="mx-auto h-8 w-8 text-[#C89B3C]" />
            <h3 className="font-editorial mt-3 text-xl font-semibold text-[#0B3825]">
              Genuine Customer Reviews Coming Soon
            </h3>
            <p className="mt-2 text-sm text-[#68736B]">
              We publish only authentic, verified reviews submitted by real Moksha Harvest customers.
              Order your favourites and share your experience on any product page.
            </p>
          </div>
        ) : (
          <div className="mt-8 grid gap-6 md:grid-cols-3">
            {reviews.slice(0, 3).map((r: { id: string; reviewerName: string; rating: number; title: string; comment: string; isVerifiedPurchase: boolean }) => (
              <div key={r.id} className="rounded-2xl border border-[#E5DFD2] bg-[#FCF9F2] p-6">
                <div className="flex items-center gap-1 text-[#C89B3C]">
                  {Array.from({ length: r.rating }).map((_, idx) => (
                    <Star key={idx} className="h-4 w-4 fill-[#C89B3C]" />
                  ))}
                </div>
                <h3 className="font-editorial mt-3 text-lg font-semibold text-[#0B3825]">{r.title}</h3>
                <p className="mt-2 text-sm text-[#68736B]">{r.comment}</p>
                <div className="mt-4 text-xs font-semibold text-[#202B23]">
                  {r.reviewerName} {r.isVerifiedPurchase ? "• Verified Buyer" : ""}
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* 12. INSTAGRAM SECTION */}
      <section className="border-t border-[#E5DFD2] bg-[#FCF9F2] py-16">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-center">
            <div>
              <span className="text-xs font-semibold uppercase tracking-[0.18em] text-[#71843C]">
                Join Our Community
              </span>
              <h2 className="font-editorial mt-1 text-3xl font-bold text-[#0B3825]">
                Follow @moksha_harvest
              </h2>
            </div>
            <a
              href="https://www.instagram.com/moksha_harvest/"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 rounded-xl border border-[#0B3825] px-5 py-2.5 text-sm font-semibold text-[#0B3825] hover:bg-[#0B3825]/5"
            >
              <InstagramIcon className="h-4 w-4" /> Visit Instagram
            </a>
          </div>
          <div className="mt-8 grid grid-cols-2 gap-4 md:grid-cols-4">
            {[
              "/images/banners/karnataka-flavours.jpg",
              "/images/products/mango-pickle-front.jpg",
              "/images/products/amla-powder-front.jpg",
              "/images/products/ragi-millets-malt-front.jpg",
            ].map((src, idx) => (
              <a
                key={src + idx}
                href="https://www.instagram.com/moksha_harvest/"
                target="_blank"
                rel="noopener noreferrer"
                className="group relative aspect-square overflow-hidden rounded-2xl border border-[#E5DFD2]"
              >
                <Image
                  src={src}
                  alt={`Moksha Harvest on Instagram ${idx + 1}`}
                  fill
                  className="object-cover transition duration-500 group-hover:scale-105"
                />
              </a>
            ))}
          </div>
        </div>
      </section>

      {/* 13. NEWSLETTER WITH EXPLICIT CONSENT */}
      <section className="border-t border-[#E5DFD2] bg-[#F8F3E7] py-16">
        <div className="mx-auto max-w-2xl px-4 text-center sm:px-6">
          <h2 className="font-editorial text-3xl font-bold text-[#0B3825]">
            Stay Connected with Moksha Harvest
          </h2>
          <p className="mt-2 text-sm text-[#68736B]">
            Receive seasonal harvest updates, traditional recipes, and new product announcements.
          </p>
          <form onSubmit={handleNewsletterSubmit} className="mt-6 space-y-3 text-left">
            <div className="grid gap-3 sm:grid-cols-5">
              <input
                type="text"
                placeholder="Your name (optional)"
                value={newsletterName}
                onChange={(e) => setNewsletterName(e.target.value)}
                className="rounded-xl border border-[#E5DFD2] bg-white px-4 py-3 text-sm outline-none focus:border-[#0B3825] sm:col-span-2"
              />
              <input
                type="email"
                required
                placeholder="Enter your email address"
                value={newsletterEmail}
                onChange={(e) => setNewsletterEmail(e.target.value)}
                className="rounded-xl border border-[#E5DFD2] bg-white px-4 py-3 text-sm outline-none focus:border-[#0B3825] sm:col-span-3"
              />
            </div>
            <label className="flex items-start gap-2.5 text-xs text-[#68736B]">
              <input
                type="checkbox"
                checked={consentChecked}
                onChange={(e) => setConsentChecked(e.target.checked)}
                className="mt-0.5 h-4 w-4 rounded border-[#E5DFD2] text-[#0B3825]"
              />
              <span>
                I explicitly consent to receive product updates and promotional emails from Moksha
                Harvest. You may unsubscribe at any time.
              </span>
            </label>
            <div className="text-center">
              <button
                type="submit"
                disabled={submittingNewsletter}
                className="mt-2 inline-flex items-center justify-center rounded-xl bg-[#0B3825] px-8 py-3 text-sm font-semibold text-[#F8F3E7] transition hover:bg-[#07281A] disabled:opacity-60"
              >
                {submittingNewsletter ? "Subscribing..." : "Subscribe"}
              </button>
            </div>
          </form>
        </div>
      </section>
    </div>
  );
}
