"use client";

import React, { useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  AlertTriangle,
  Heart,
  Leaf,
  MapPin,
  MessageCircle,
  Minus,
  Plus,
  Share2,
  ShieldCheck,
  ShoppingBag,
  Star,
  Truck,
  Zap,
  ZoomIn,
} from "lucide-react";
import { storefrontApi } from "@/services/storefrontService";
import { ApiError } from "@/lib/api";
import { useCartActions, usePublicSettings, useWishlist } from "@/hooks/useCartWishlist";
import { useCartUiStore } from "@/stores/useCartUiStore";
import { useAuthStore } from "@/stores/useAuthStore";
import { ProductCard } from "@/components/shop/ProductCard";
import { buildWhatsAppLink, formatInr, formatPackagingLabel } from "@/lib/utils";
import type { PagedResult, ProductDetail, ProductSummary } from "@/types";

export function ProductDetailClient({
  slug,
  initialProduct,
}: {
  slug: string;
  initialProduct?: ProductDetail;
}) {
  const router = useRouter();
  const qc = useQueryClient();
  const { addToCart, toggleWishlist } = useCartActions();
  const { data: wishlist } = useWishlist();
  const { data: settings } = usePublicSettings();
  const { pushToast } = useCartUiStore();
  const { session } = useAuthStore();

  const {
    data: product,
    isLoading,
    isPlaceholderData,
    error,
    refetch,
    isFetching,
  } = useQuery({
    queryKey: ["product", slug],
    queryFn: () => storefrontApi.getProductBySlug(slug),
    initialData: initialProduct,
    staleTime: 2 * 60 * 1000,
    gcTime: 10 * 60 * 1000,
    placeholderData: (): ProductDetail | undefined => {
      if (initialProduct) return initialProduct;
      // Render instantly from any already-cached product list while full details load
      const lists = qc.getQueriesData<PagedResult<ProductSummary>>({ queryKey: ["products"] });
      for (const [, list] of lists) {
        const match = list?.items?.find((p) => p.slug.toLowerCase() === slug.toLowerCase());
        if (match) {
          return {
            id: match.id,
            categoryId: "",
            categoryName: match.categoryName,
            categorySlug: match.categorySlug,
            name: match.name,
            slug: match.slug,
            shortDescription: match.shortDescription,
            description: match.shortDescription,
            countryOfOrigin: "India",
            isVegetarian: match.isVegetarian,
            isFeatured: match.isFeatured,
            isBestSeller: match.isBestSeller,
            averageRating: match.averageRating,
            reviewCount: match.reviewCount,
            complianceReviewStatus: "Pending",
            variants: match.variants,
            images: [
              {
                id: "preview",
                imageUrl: match.primaryImageUrl,
                altText: match.name,
                imageType: "FrontPackaging",
                isPrimary: true,
                displayOrder: 1,
                isClientApproved: true,
              },
            ],
            ingredients: [],
            nutritionFacts: [],
            allergens: [],
            reviews: [],
            relatedProducts: [],
          };
        }
      }
      return undefined;
    },
  });

  const [selectedVariantId, setSelectedVariantId] = useState("");
  const [quantity, setQuantity] = useState(1);
  const [activeImageIdx, setActiveImageIdx] = useState(0);
  const [zoomed, setZoomed] = useState(false);

  const [pinCode, setPinCode] = useState("");
  const [pinError, setPinError] = useState<string | null>(null);
  const [pinResult, setPinResult] = useState<{
    isServiceable: boolean;
    message: string;
    isCodAvailable: boolean;
    shippingCharge: number;
  } | null>(null);
  const [checkingPin, setCheckingPin] = useState(false);

  const [reviewRating, setReviewRating] = useState(5);
  const [reviewTitle, setReviewTitle] = useState("");
  const [reviewComment, setReviewComment] = useState("");
  const [submittingReview, setSubmittingReview] = useState(false);

  if (isLoading) {
    return (
      <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="grid gap-10 lg:grid-cols-2">
          <div className="aspect-square animate-pulse rounded-2xl bg-[#E5DFD2]/60" />
          <div className="space-y-4">
            <div className="h-8 w-2/3 animate-pulse rounded bg-[#E5DFD2]/60" />
            <div className="h-24 animate-pulse rounded bg-[#E5DFD2]/60" />
          </div>
        </div>
      </div>
    );
  }

  if (error || !product) {
    const status = error instanceof ApiError ? error.status : undefined;
    const isNotFound = status === 404 || (!error && !product);

    if (!isNotFound) {
      return (
        <div className="mx-auto max-w-3xl px-4 py-20 text-center">
          <h1 className="font-editorial text-3xl font-bold text-[#0B3825]">
            Temporarily Busy
          </h1>
          <p className="mt-2 text-sm text-[#68736B]">
            A lot of shoppers are viewing this product right now or the connection timed out. Please try again.
          </p>
          <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              onClick={() => void refetch()}
              disabled={isFetching}
              className="rounded-xl bg-[#0B3825] px-6 py-3 text-sm font-semibold text-[#F8F3E7] hover:bg-[#07281A] disabled:opacity-60"
            >
              {isFetching ? "Retrying..." : "Try Again"}
            </button>
            <Link
              href="/shop"
              className="rounded-xl border border-[#0B3825] px-6 py-3 text-sm font-semibold text-[#0B3825] hover:bg-[#0B3825]/5"
            >
              Browse All Products
            </Link>
          </div>
        </div>
      );
    }

    return (
      <div className="mx-auto max-w-3xl px-4 py-20 text-center">
        <h1 className="font-editorial text-3xl font-bold text-[#0B3825]">Product Not Found</h1>
        <p className="mt-2 text-sm text-[#68736B]">
          The product you requested may have moved or is currently unavailable.
        </p>
        <Link
          href="/shop"
          className="mt-6 inline-block rounded-xl bg-[#0B3825] px-6 py-3 text-sm font-semibold text-[#F8F3E7]"
        >
          Browse All Products
        </Link>
      </div>
    );
  }

  const selectedVariant =
    product.variants.find((v) => v.id === selectedVariantId) ?? product.variants[0];
  const images = product.images.length
    ? product.images
    : [{ id: "fallback", imageUrl: "/images/brand/moksha-logo.jpg", altText: product.name, imageType: "FrontPackaging", isPrimary: true, displayOrder: 1, isClientApproved: false }];
  const activeImage = images[activeImageIdx] ?? images[0];

  const isWishlisted = Boolean(wishlist?.items.some((i) => i.productId === product.id));

  const handleBuyNow = async () => {
    if (!selectedVariant) return;
    try {
      await addToCart.mutateAsync({ variantId: selectedVariant.id, quantity, silentOpen: true });
      router.push("/checkout");
    } catch {
      // error toast already displayed by mutation onError
    }
  };

  const handleCheckPin = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = pinCode.trim();
    if (!/^[1-9][0-9]{5}$/.test(cleaned)) {
      setPinResult(null);
      setPinError("Enter a valid 6-digit Indian PIN code.");
      pushToast("Invalid PIN code", "Enter a valid 6-digit Indian PIN code.", "error");
      return;
    }
    setPinError(null);
    setCheckingPin(true);
    try {
      const res = await storefrontApi.checkShipping(
        cleaned,
        undefined,
        (selectedVariant?.sellingPrice ?? 0) * quantity
      );
      setPinResult(res);
    } catch (err) {
      setPinResult(null);
      setPinError((err as Error).message);
      pushToast("Check failed", (err as Error).message, "error");
    } finally {
      setCheckingPin(false);
    }
  };

  const handleShare = async () => {
    const url = typeof window !== "undefined" ? window.location.href : "";
    if (navigator.share) {
      await navigator.share({ title: product.name, text: product.shortDescription, url }).catch(() => {});
    } else if (navigator.clipboard) {
      await navigator.clipboard.writeText(url);
      pushToast("Link copied", "Product link copied to clipboard.");
    }
  };

  const handleReviewSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!session) return;
    setSubmittingReview(true);
    try {
      await storefrontApi.submitReview({
        productId: product.id,
        reviewerName: session.fullName,
        rating: reviewRating,
        title: reviewTitle,
        comment: reviewComment,
      });
      pushToast("Review submitted", "Your review is queued for verification.");
      setReviewTitle("");
      setReviewComment("");
      qc.invalidateQueries({ queryKey: ["product", slug] });
    } catch (err) {
      pushToast("Review failed", (err as Error).message, "error");
    } finally {
      setSubmittingReview(false);
    }
  };

  const whatsAppUrl = buildWhatsAppLink(
    `Hello Moksha Harvest! I am interested in your ${product.name}, ${selectedVariant?.variantLabel.replace(" (Demo)", "") ?? ""}. Please share more details.`
  );

  const productSchema = {
    "@context": "https://schema.org",
    "@type": "Product",
    name: product.name,
    description: product.shortDescription,
    image: activeImage.imageUrl,
    brand: { "@type": "Brand", name: "Moksha Harvest" },
    offers: selectedVariant
      ? {
          "@type": "Offer",
          priceCurrency: "INR",
          price: selectedVariant.sellingPrice,
          availability: selectedVariant.isInStock
            ? "https://schema.org/InStock"
            : "https://schema.org/OutOfStock",
        }
      : undefined,
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 pb-28 sm:px-6 lg:px-8">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(productSchema) }}
      />

      {/* Breadcrumbs */}
      <nav aria-label="Breadcrumb" className="mb-6 flex items-center gap-2 text-xs text-[#68736B]">
        <Link href="/" className="hover:text-[#0B3825]">Home</Link>
        <span>/</span>
        <Link href="/shop" className="hover:text-[#0B3825]">Shop</Link>
        <span>/</span>
        <Link href={`/shop/${product.categorySlug}`} className="hover:text-[#0B3825]">{product.categoryName}</Link>
        <span>/</span>
        <span className="font-semibold text-[#0B3825]">{product.name}</span>
      </nav>

      <div className="grid gap-10 lg:grid-cols-12">
        {/* Gallery */}
        <div className="lg:col-span-6">
          <div className="group relative aspect-square overflow-hidden rounded-2xl border border-[#E5DFD2] bg-[#FCF9F2]">
            <Image
              src={activeImage.imageUrl}
              alt={activeImage.altText}
              fill
              priority
              unoptimized={activeImage.imageUrl.toLowerCase().endsWith(".svg")}
              className={`object-cover transition duration-500 ${zoomed ? "scale-150 cursor-zoom-out" : "cursor-zoom-in"}`}
              onClick={() => setZoomed((z) => !z)}
            />
            <button
              type="button"
              onClick={() => setZoomed((z) => !z)}
              aria-label="Toggle image zoom"
              className="absolute bottom-3 right-3 rounded-full bg-white/90 p-2 text-[#202B23] shadow-sm"
            >
              <ZoomIn className="h-4 w-4" />
            </button>
            {!activeImage.isClientApproved && (
              <span className="absolute left-3 top-3 rounded-full bg-[#FCF9F2]/90 px-3 py-1 text-[11px] font-medium text-[#593822] shadow-xs">
                Packaging Mockup (Pending Final Client Approval)
              </span>
            )}
          </div>

          {images.length > 1 && (
            <div className="mt-3 flex gap-3 overflow-x-auto">
              {images.map((img, idx) => (
                <button
                  key={img.id}
                  type="button"
                  onClick={() => {
                    setActiveImageIdx(idx);
                    setZoomed(false);
                  }}
                  className={`relative h-20 w-20 shrink-0 overflow-hidden rounded-xl border-2 ${
                    idx === activeImageIdx ? "border-[#0B3825]" : "border-[#E5DFD2]"
                  }`}
                >
                  <Image
                    src={img.imageUrl}
                    alt={img.altText}
                    fill
                    unoptimized={img.imageUrl.toLowerCase().endsWith(".svg")}
                    className="object-cover"
                  />
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Product Details & Purchase Box */}
        <div className="lg:col-span-6">
          <div className="flex items-center justify-between gap-3">
            <Link
              href={`/shop/${product.categorySlug}`}
              className="text-xs font-semibold uppercase tracking-[0.16em] text-[#71843C]"
            >
              {product.categoryName}
            </Link>
            {product.isVegetarian && (
              <span className="inline-flex items-center gap-1.5 rounded-md border border-[#71843C]/40 bg-[#FCF9F2] px-2 py-0.5 text-[11px] font-medium text-[#0B3825]">
                <span className="h-2.5 w-2.5 rounded-xs border border-[#0B3825] bg-[#2E7D32]" />
                100% Vegetarian
              </span>
            )}
          </div>

          <h1 className="font-editorial mt-2 text-3xl font-bold text-[#0B3825] sm:text-4xl">
            {product.name}
          </h1>

          {product.reviewCount > 0 && (
            <div className="mt-2 flex items-center gap-2 text-sm">
              <div className="flex items-center gap-0.5 text-[#C89B3C]">
                <Star className="h-4 w-4 fill-[#C89B3C]" />
              </div>
              <span className="font-semibold">{product.averageRating.toFixed(1)}</span>
              <span className="text-[#68736B]">({product.reviewCount} verified reviews)</span>
            </div>
          )}

          <p className="mt-3 text-base leading-relaxed text-[#68736B]">{product.shortDescription}</p>

          {/* Price */}
          {selectedVariant && (
            <div className="mt-5 flex flex-wrap items-baseline gap-3 rounded-xl border border-[#E5DFD2] bg-[#FCF9F2] p-4">
              <span className="text-3xl font-bold text-[#0B3825]">
                {formatInr(selectedVariant.sellingPrice)}
              </span>
              {selectedVariant.mrp > selectedVariant.sellingPrice && (
                <>
                  <span className="text-base text-[#68736B] line-through">
                    MRP {formatInr(selectedVariant.mrp)}
                  </span>
                  <span className="rounded-full bg-[#801D35] px-2.5 py-0.5 text-xs font-semibold text-white">
                    Save {selectedVariant.discountPercent}%
                  </span>
                </>
              )}
              <span className="ml-auto text-xs text-[#68736B]">
                Incl. of {selectedVariant.taxRatePercent}% GST
                {selectedVariant.isDemoPrice ? " • Example Dev Price" : ""}
              </span>
            </div>
          )}

          {/* Variants */}
          <div className="mt-6">
            <div className="flex items-center justify-between text-xs font-semibold uppercase tracking-wider text-[#202B23]">
              <span>Select Net Weight / Pack Size</span>
              <span className="text-[#68736B]">SKU: {selectedVariant?.sku}</span>
            </div>
            <div className="mt-2.5 flex flex-wrap gap-2.5">
              {product.variants.map((v) => {
                const active = v.id === selectedVariant?.id;
                return (
                  <button
                    key={v.id}
                    type="button"
                    onClick={() => setSelectedVariantId(v.id)}
                    className={`rounded-xl border px-4 py-2.5 text-sm font-semibold transition ${
                      active
                        ? "border-[#0B3825] bg-[#0B3825] text-[#F8F3E7]"
                        : "border-[#E5DFD2] bg-white text-[#202B23] hover:border-[#0B3825]"
                    }`}
                  >
                    {v.variantLabel} — {formatInr(v.sellingPrice)}
                  </button>
                );
              })}
            </div>
            {selectedVariant && (
              <p className="mt-2 text-xs text-[#68736B]">
                Packaging: <strong className="text-[#202B23]">{formatPackagingLabel(selectedVariant.packagingType)}</strong> •{" "}
                {selectedVariant.isInStock ? (
                  <span className="text-[#0B3825]">
                    In Stock ({selectedVariant.availableStock} available)
                  </span>
                ) : (
                  <span className="text-[#801D35]">Currently Out of Stock</span>
                )}
              </p>
            )}
          </div>

          {/* Quantity & Actions */}
          <div className="mt-6 flex flex-wrap items-center gap-3">
            <div className="inline-flex items-center rounded-xl border border-[#E5DFD2] bg-white">
              <button
                type="button"
                aria-label="Decrease quantity"
                onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                className="px-3.5 py-3 hover:bg-[#F8F3E7]"
              >
                <Minus className="h-4 w-4" />
              </button>
              <span className="min-w-[38px] text-center text-sm font-bold">{quantity}</span>
              <button
                type="button"
                aria-label="Increase quantity"
                disabled={!selectedVariant || quantity >= selectedVariant.availableStock}
                onClick={() => setQuantity((q) => q + 1)}
                className="px-3.5 py-3 hover:bg-[#F8F3E7] disabled:opacity-40"
              >
                <Plus className="h-4 w-4" />
              </button>
            </div>

            <button
              type="button"
              disabled={!selectedVariant?.isInStock || addToCart.isPending}
              onClick={() =>
                selectedVariant && addToCart.mutate({ variantId: selectedVariant.id, quantity })
              }
              className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl bg-[#0B3825] px-6 py-3.5 text-sm font-semibold text-[#F8F3E7] transition hover:bg-[#07281A] disabled:bg-[#E5DFD2] disabled:text-[#68736B]"
            >
              <ShoppingBag className="h-4 w-4" />
              {selectedVariant?.isInStock ? "Add to Cart" : "Out of Stock"}
            </button>

            <button
              type="button"
              disabled={!selectedVariant?.isInStock || addToCart.isPending}
              onClick={handleBuyNow}
              className="inline-flex items-center justify-center gap-2 rounded-xl border border-[#0B3825] bg-[#FCF9F2] px-5 py-3.5 text-sm font-semibold text-[#0B3825] hover:bg-[#0B3825]/5 disabled:opacity-50"
            >
              <Zap className="h-4 w-4" /> Buy Now
            </button>
          </div>

          {/* Wishlist, Share, WhatsApp */}
          <div className="mt-4 flex flex-wrap gap-2.5">
            <button
              type="button"
              onClick={() =>
                toggleWishlist.mutate({
                  productId: product.id,
                  variantId: selectedVariant?.id,
                  isWishlisted,
                })
              }
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#E5DFD2] bg-white px-3.5 py-2 text-xs font-semibold text-[#202B23] hover:border-[#0B3825]"
            >
              <Heart className={`h-4 w-4 ${isWishlisted ? "fill-[#801D35] text-[#801D35]" : ""}`} />
              {isWishlisted ? "Saved in Wishlist" : "Add to Wishlist"}
            </button>

            <button
              type="button"
              onClick={handleShare}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#E5DFD2] bg-white px-3.5 py-2 text-xs font-semibold text-[#202B23] hover:border-[#0B3825]"
            >
              <Share2 className="h-4 w-4" /> Share
            </button>

            <a
              href={whatsAppUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#0B3825]/30 bg-[#0B3825]/5 px-3.5 py-2 text-xs font-semibold text-[#0B3825] hover:bg-[#0B3825]/10"
            >
              <MessageCircle className="h-4 w-4" /> Enquire on WhatsApp
            </a>
          </div>

          {/* Delivery PIN code checker */}
          <div className="mt-6 rounded-2xl border border-[#E5DFD2] bg-[#FCF9F2] p-4">
            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#0B3825]">
              <MapPin className="h-4 w-4 text-[#C89B3C]" /> Check Delivery Availability
            </div>
            <form onSubmit={handleCheckPin} className="mt-2.5 flex gap-2">
              <input
                type="text"
                maxLength={6}
                placeholder="Enter 6-digit PIN (e.g. 560001)"
                value={pinCode}
                onChange={(e) => {
                  setPinCode(e.target.value.replace(/\D/g, ""));
                  if (pinError) setPinError(null);
                }}
                className="flex-1 rounded-lg border border-[#E5DFD2] bg-white px-3 py-2 text-sm outline-none focus:border-[#0B3825]"
              />
              <button
                type="submit"
                disabled={checkingPin}
                className="rounded-lg bg-[#0B3825] px-4 py-2 text-xs font-semibold text-[#F8F3E7]"
              >
                {checkingPin ? "Checking..." : "Check"}
              </button>
            </form>
            {pinError && (
              <p role="alert" className="mt-2 text-xs font-semibold text-[#801D35]">
                {pinError}
              </p>
            )}
            {pinResult && (
              <div className="mt-2.5 flex items-start gap-2 text-xs">
                <Truck className="mt-0.5 h-4 w-4 shrink-0 text-[#71843C]" />
                <div>
                  <p className="font-semibold text-[#202B23]">{pinResult.message}</p>
                  {pinResult.isServiceable && (
                    <p className="text-[#68736B]">
                      Shipping: {pinResult.shippingCharge === 0 ? "Free" : formatInr(pinResult.shippingCharge)} •{" "}
                      {pinResult.isCodAvailable ? "COD Available" : "Prepaid Only"}
                    </p>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Product Specifications, Ingredients, Allergens, Storage & Compliance */}
      <div className="mt-14 grid gap-8 lg:grid-cols-12">
        <div className="space-y-6 lg:col-span-7">
          <div className="rounded-2xl border border-[#E5DFD2] bg-[#FCF9F2] p-6">
            <h2 className="font-editorial text-2xl font-bold text-[#0B3825]">About This Product</h2>
            <p className="mt-3 leading-relaxed text-[#202B23]">{product.description}</p>
            {product.howToUse && (
              <div className="mt-5 border-t border-[#E5DFD2] pt-4">
                <h3 className="font-editorial text-lg font-semibold text-[#0B3825]">How to Use / Serving Ideas</h3>
                <p className="mt-1.5 text-sm leading-relaxed text-[#68736B]">{product.howToUse}</p>
              </div>
            )}
            {product.storageInstructions && (
              <div className="mt-4 border-t border-[#E5DFD2] pt-4">
                <h3 className="font-editorial text-lg font-semibold text-[#0B3825]">Storage &amp; Shelf Life</h3>
                <p className="mt-1.5 text-sm text-[#68736B]">{product.storageInstructions}</p>
                {product.shelfLife && (
                  <p className="mt-1 text-xs font-medium text-[#202B23]">Shelf Life: {product.shelfLife}</p>
                )}
              </div>
            )}
          </div>

          {/* Ingredients */}
          <div className="rounded-2xl border border-[#E5DFD2] bg-[#FCF9F2] p-6">
            <div className="flex items-center gap-2">
              <Leaf className="h-5 w-5 text-[#71843C]" />
              <h2 className="font-editorial text-2xl font-bold text-[#0B3825]">
                Ingredients{isPlaceholderData ? "" : ` (${product.ingredients.length})`}
              </h2>
            </div>
            {isPlaceholderData ? (
              <div className="mt-4 flex flex-wrap gap-2">
                {[1, 2, 3, 4, 5].map((i) => (
                  <span key={i} className="h-8 w-24 animate-pulse rounded-lg bg-[#E5DFD2]/60" />
                ))}
              </div>
            ) : (
            <div className="mt-4 flex flex-wrap gap-2">
              {product.ingredients.map((ing) => (
                <span
                  key={ing.id}
                  className="rounded-lg border border-[#E5DFD2] bg-white px-3 py-1.5 text-sm font-medium text-[#202B23]"
                >
                  {ing.name}
                  {ing.percentageOrNote ? ` (${ing.percentageOrNote})` : ""}
                </span>
              ))}
            </div>
            )}

            {product.allergens.length > 0 && (
              <div className="mt-5 rounded-xl border border-[#801D35]/30 bg-[#FDF2F4] p-4">
                <div className="flex items-center gap-2 text-sm font-bold text-[#801D35]">
                  <AlertTriangle className="h-4 w-4" /> Allergen Declaration
                </div>
                <ul className="mt-2 list-disc pl-5 text-xs text-[#202B23]">
                  {product.allergens.map((a) => (
                    <li key={a.id}>
                      <strong>{a.allergenName}</strong>
                      {a.severityNote ? ` — ${a.severityNote}` : ""}
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        </div>

        {/* Nutrition & Manufacturer Compliance */}
        <div className="space-y-6 lg:col-span-5">
          <div className="rounded-2xl border border-[#E5DFD2] bg-[#FCF9F2] p-6">
            <h2 className="font-editorial text-xl font-bold text-[#0B3825]">
              Nutritional Information &amp; Food Compliance
            </h2>
            {product.nutritionFacts.length > 0 ? (
              <table className="mt-4 w-full text-sm">
                <thead>
                  <tr className="border-b border-[#E5DFD2] text-left text-xs uppercase text-[#68736B]">
                    <th className="py-2">Nutrient</th>
                    <th className="py-2 text-right">Per Serving</th>
                  </tr>
                </thead>
                <tbody>
                  {product.nutritionFacts.map((n) => (
                    <tr key={n.id} className="border-b border-[#E5DFD2]/60">
                      <td className="py-2 font-medium">{n.nutrientName}</td>
                      <td className="py-2 text-right">{n.value} {n.unit ?? ""}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            ) : (
              <p className="mt-3 text-sm text-[#68736B]">
                Nutritional analysis values are configurable by the Moksha Harvest team in the Admin
                Panel once laboratory testing is confirmed. No unverified nutrition values are
                displayed.
              </p>
            )}

            <div className="mt-5 space-y-2 border-t border-[#E5DFD2] pt-4 text-xs text-[#68736B]">
              <div className="flex items-center gap-2 text-[#0B3825]">
                <ShieldCheck className="h-4 w-4" />
                <span>Country of Origin: {product.countryOfOrigin}</span>
              </div>
              <div>
                Manufacturer / Packer:{" "}
                {product.manufacturerDetails || settings?.manufacturerDetails || "Configurable in Admin Settings"}
              </div>
              {settings?.fssaiLicenseNumber && (
                <div>FSSAI Licence No.: {settings.fssaiLicenseNumber}</div>
              )}
              {product.complianceNotes && (
                <div className="rounded-lg bg-[#F8F3E7] p-2.5 text-[11px] text-[#593822]">
                  {product.complianceNotes}
                </div>
              )}
            </div>
          </div>

          {/* Customer Reviews */}
          <div className="rounded-2xl border border-[#E5DFD2] bg-[#FCF9F2] p-6">
            <h2 className="font-editorial text-xl font-bold text-[#0B3825]">Customer Reviews</h2>
            {isPlaceholderData ? (
              <div className="mt-4 space-y-3">
                <div className="h-12 animate-pulse rounded-lg bg-[#E5DFD2]/60" />
                <div className="h-12 animate-pulse rounded-lg bg-[#E5DFD2]/60" />
              </div>
            ) : product.reviews.length === 0 ? (
              <p className="mt-2 text-sm text-[#68736B]">
                No verified reviews yet for {product.name}. Be the first to review after purchasing!
              </p>
            ) : (
              <div className="mt-4 space-y-4">
                {product.reviews.map((r) => (
                  <div key={r.id} className="border-b border-[#E5DFD2] pb-3 last:border-none">
                    <div className="flex items-center justify-between">
                      <span className="text-sm font-semibold">{r.reviewerName}</span>
                      <span className="text-xs text-[#C89B3C]">{"★".repeat(r.rating)}</span>
                    </div>
                    <p className="mt-1 text-xs font-semibold text-[#0B3825]">{r.title}</p>
                    <p className="mt-1 text-xs text-[#68736B]">{r.comment}</p>
                  </div>
                ))}
              </div>
            )}

            {session ? (
              <form onSubmit={handleReviewSubmit} className="mt-5 space-y-3 border-t border-[#E5DFD2] pt-4">
                <h3 className="text-xs font-bold uppercase tracking-wider text-[#0B3825]">Write a Review</h3>
                <select
                  aria-label="Rating"
                  value={reviewRating}
                  onChange={(e) => setReviewRating(Number(e.target.value))}
                  className="w-full rounded-lg border border-[#E5DFD2] bg-white px-3 py-2 text-xs"
                >
                  {[5, 4, 3, 2, 1].map((n) => (
                    <option key={n} value={n}>{n} Stars</option>
                  ))}
                </select>
                <input
                  type="text"
                  required
                  placeholder="Review headline"
                  value={reviewTitle}
                  onChange={(e) => setReviewTitle(e.target.value)}
                  className="w-full rounded-lg border border-[#E5DFD2] bg-white px-3 py-2 text-xs"
                />
                <textarea
                  required
                  rows={3}
                  placeholder="Share your honest feedback (min 10 chars)..."
                  value={reviewComment}
                  onChange={(e) => setReviewComment(e.target.value)}
                  className="w-full rounded-lg border border-[#E5DFD2] bg-white px-3 py-2 text-xs"
                />
                <button
                  type="submit"
                  disabled={submittingReview}
                  className="rounded-lg bg-[#0B3825] px-4 py-2 text-xs font-semibold text-[#F8F3E7]"
                >
                  {submittingReview ? "Submitting..." : "Submit Review"}
                </button>
              </form>
            ) : (
              <p className="mt-4 text-xs text-[#68736B]">
                <Link href="/login" className="font-semibold text-[#0B3825] underline">Sign in</Link> to submit a review.
              </p>
            )}
          </div>
        </div>
      </div>

      {/* Related Products */}
      {product.relatedProducts.length > 0 && (
        <section className="mt-16 border-t border-[#E5DFD2] pt-12">
          <h2 className="font-editorial text-2xl font-bold text-[#0B3825]">You May Also Like</h2>
          <div className="mt-6 grid grid-cols-2 gap-3 sm:gap-6 lg:grid-cols-4">
            {product.relatedProducts.map((rp) => (
              <ProductCard key={rp.id} product={rp} />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
