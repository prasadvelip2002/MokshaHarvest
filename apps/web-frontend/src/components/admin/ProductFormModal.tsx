"use client";

import React, { useEffect, useState } from "react";
import { ImagePlus, Plus, Trash2, Upload, X } from "lucide-react";
import { adminApi } from "@/services/adminService";
import { API_BASE_URL } from "@/lib/api";
import { useCartUiStore } from "@/stores/useCartUiStore";
import type { Category } from "@/types";

export interface AdminProductVariant {
  id?: string;
  sku: string;
  weight: number;
  weightUnit: string;
  variantLabel: string;
  packagingType: string;
  mrp: number;
  sellingPrice: number;
  taxRatePercent: number;
  hsnCode?: string | null;
  imageUrl?: string | null;
  isActive: boolean;
  lowStockThreshold: number;
  isDemoPrice: boolean;
  availableStock?: number;
  initialStock?: number;
}

export interface AdminProductImage {
  imageUrl: string;
  altText: string;
  imageType: string;
  isPrimary: boolean;
  displayOrder: number;
  isClientApproved: boolean;
}

export interface AdminProductRecord {
  id: string;
  categoryId: string;
  name: string;
  slug: string;
  shortDescription?: string;
  description?: string;
  howToUse?: string | null;
  storageInstructions?: string | null;
  shelfLife?: string | null;
  manufacturerDetails?: string | null;
  isVegetarian?: boolean;
  isFeatured: boolean;
  isBestSeller?: boolean;
  isActive: boolean;
  isDraft?: boolean;
  metaTitle?: string | null;
  metaDescription?: string | null;
  complianceReviewStatus: string;
  complianceNotes?: string | null;
  images?: AdminProductImage[];
  variants: AdminProductVariant[];
}

function toSlug(name: string): string {
  return name
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

function resolveImagePreview(url: string): string {
  if (!url) return "";
  if (url.startsWith("/uploads/")) return `${API_BASE_URL}${url}`;
  return url;
}

const DEFAULT_VARIANT: AdminProductVariant = {
  sku: "",
  weight: 250,
  weightUnit: "G",
  variantLabel: "250g",
  packagingType: "StandUpPouch",
  mrp: 299,
  sellingPrice: 249,
  taxRatePercent: 5,
  hsnCode: "",
  isActive: true,
  lowStockThreshold: 5,
  isDemoPrice: false,
  initialStock: 25,
};

export function ProductFormModal({
  open,
  categories,
  editingProduct,
  onClose,
  onSaved,
}: {
  open: boolean;
  categories: Category[];
  editingProduct: AdminProductRecord | null;
  onClose: () => void;
  onSaved: () => void;
}) {
  if (!open) return null;

  return (
    <ProductFormModalInner
      key={editingProduct?.id ?? "new-product"}
      categories={categories}
      editingProduct={editingProduct}
      onClose={onClose}
      onSaved={onSaved}
    />
  );
}

function ProductFormModalInner({
  categories,
  editingProduct,
  onClose,
  onSaved,
}: {
  categories: Category[];
  editingProduct: AdminProductRecord | null;
  onClose: () => void;
  onSaved: () => void;
}) {
  const { pushToast } = useCartUiStore();
  const isEditing = Boolean(editingProduct);

  const [categoryId, setCategoryId] = useState(
    editingProduct?.categoryId || categories[0]?.id || ""
  );
  const [name, setName] = useState(editingProduct?.name || "");
  const [slug, setSlug] = useState(editingProduct?.slug || "");
  const [slugTouched, setSlugTouched] = useState(Boolean(editingProduct));
  const [shortDescription, setShortDescription] = useState(editingProduct?.shortDescription || "");
  const [description, setDescription] = useState(editingProduct?.description || "");
  const [howToUse, setHowToUse] = useState(editingProduct?.howToUse || "");
  const [storageInstructions, setStorageInstructions] = useState(editingProduct?.storageInstructions || "");
  const [shelfLife, setShelfLife] = useState(editingProduct?.shelfLife || "");
  const [manufacturerDetails, setManufacturerDetails] = useState(editingProduct?.manufacturerDetails || "");
  const [isVegetarian, setIsVegetarian] = useState(editingProduct?.isVegetarian ?? true);
  const [isFeatured, setIsFeatured] = useState(editingProduct?.isFeatured ?? false);
  const [isBestSeller, setIsBestSeller] = useState(editingProduct?.isBestSeller ?? false);
  const [isActive, setIsActive] = useState(editingProduct?.isActive ?? true);
  const [isDraft, setIsDraft] = useState(editingProduct?.isDraft ?? false);
  const [complianceReviewStatus, setComplianceReviewStatus] = useState(
    editingProduct?.complianceReviewStatus || "PendingClientApproval"
  );
  const [complianceNotes, setComplianceNotes] = useState(editingProduct?.complianceNotes || "");

  const [variants, setVariants] = useState<AdminProductVariant[]>(
    editingProduct && editingProduct.variants.length > 0
      ? editingProduct.variants.map((v) => ({
          ...v,
          hsnCode: v.hsnCode || "",
          initialStock: v.availableStock ?? 0,
        }))
      : [{ ...DEFAULT_VARIANT }]
  );
  const [images, setImages] = useState<AdminProductImage[]>(
    editingProduct
      ? (editingProduct.images ?? []).map((img, i) => ({
          ...img,
          displayOrder: img.displayOrder || i + 1,
        }))
      : []
  );
  const [manualImageUrl, setManualImageUrl] = useState("");
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [onClose]);

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    e.target.value = "";
    setUploading(true);
    setFormError(null);
    try {
      const url = await adminApi.uploadImage(file, "products");
      setImages((prev) => [
        ...prev,
        {
          imageUrl: url,
          altText: name.trim() || file.name,
          imageType: "FrontPackaging",
          isPrimary: prev.length === 0,
          displayOrder: prev.length + 1,
          isClientApproved: true,
        },
      ]);
      pushToast("Image uploaded", "Product image ready to save.");
    } catch (err) {
      pushToast("Upload failed", (err as Error).message, "error");
      setFormError((err as Error).message);
    } finally {
      setUploading(false);
    }
  };

  const handleAddManualImage = () => {
    const trimmed = manualImageUrl.trim();
    if (!trimmed) return;
    if (!trimmed.startsWith("/") && !trimmed.startsWith("http://") && !trimmed.startsWith("https://")) {
      setFormError("Image URL must start with https://, http://, or /.");
      return;
    }
    setImages((prev) => [
      ...prev,
      {
        imageUrl: trimmed,
        altText: name.trim() || "Product image",
        imageType: "FrontPackaging",
        isPrimary: prev.length === 0,
        displayOrder: prev.length + 1,
        isClientApproved: true,
      },
    ]);
    setManualImageUrl("");
    setFormError(null);
  };

  const updateVariant = (idx: number, patch: Partial<AdminProductVariant>) => {
    setVariants((prev) => prev.map((v, i) => (i === idx ? { ...v, ...patch } : v)));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    if (!categoryId) {
      setFormError("Please select a category.");
      return;
    }
    if (!name.trim() || !slug.trim()) {
      setFormError("Product name and slug are required.");
      return;
    }
    if (variants.length === 0) {
      setFormError("Add at least one variant.");
      return;
    }
    for (const v of variants) {
      if (!v.sku.trim() || !v.variantLabel.trim()) {
        setFormError("Every variant needs a SKU and label (e.g. 250g).");
        return;
      }
      if (v.sellingPrice <= 0 || v.mrp < v.sellingPrice) {
        setFormError(`Check pricing for ${v.variantLabel}: Selling price must be > 0 and <= MRP.`);
        return;
      }
    }

    const payload = {
      categoryId,
      name: name.trim(),
      slug: slug.trim().toLowerCase(),
      shortDescription: shortDescription.trim(),
      description: description.trim() || shortDescription.trim(),
      howToUse: howToUse.trim() || null,
      storageInstructions: storageInstructions.trim() || null,
      shelfLife: shelfLife.trim() || null,
      manufacturerDetails: manufacturerDetails.trim() || null,
      isVegetarian,
      isFeatured,
      isBestSeller,
      isActive,
      isDraft,
      metaTitle: editingProduct?.metaTitle ?? null,
      metaDescription: editingProduct?.metaDescription ?? null,
      complianceReviewStatus,
      complianceNotes: complianceNotes.trim() || null,
      variants: variants.map((v) => ({
        id: v.id ?? null,
        sku: v.sku.trim(),
        weight: Number(v.weight),
        weightUnit: v.weightUnit,
        variantLabel: v.variantLabel.trim(),
        packagingType: v.packagingType,
        mrp: Number(v.mrp),
        sellingPrice: Number(v.sellingPrice),
        taxRatePercent: Number(v.taxRatePercent),
        hsnCode: v.hsnCode?.trim() || null,
        imageUrl: v.imageUrl?.trim() || null,
        isActive: v.isActive,
        lowStockThreshold: Number(v.lowStockThreshold),
        isDemoPrice: Boolean(v.isDemoPrice),
        initialStock: Number(v.initialStock ?? v.availableStock ?? 0),
      })),
      ingredients: [],
      nutritionFacts: [],
      allergens: [],
      images: images.map((img, i) => ({
        imageUrl: img.imageUrl,
        altText: img.altText || name.trim(),
        imageType: img.imageType || "FrontPackaging",
        isPrimary: img.isPrimary || (!images.some((x) => x.isPrimary) && i === 0),
        displayOrder: i + 1,
        isClientApproved: img.isClientApproved,
      })),
    };

    setSaving(true);
    try {
      if (isEditing && editingProduct) {
        await adminApi.updateProduct(editingProduct.id, payload);
        pushToast("Product updated", `${name.trim()} has been saved.`);
      } else {
        await adminApi.createProduct(payload);
        pushToast("Product added", `${name.trim()} is now in your catalogue.`);
      }
      onSaved();
      onClose();
    } catch (err) {
      const msg = (err as Error).message;
      setFormError(msg);
      pushToast("Save failed", msg, "error");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#202B23]/60 p-3 backdrop-blur-xs sm:p-6"
      role="dialog"
      aria-modal="true"
      aria-labelledby="product-form-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="relative flex max-h-[92vh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl border border-[#E5DFD2] bg-[#FCF9F2] shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-[#E5DFD2] bg-[#F8F3E7] px-5 py-4 sm:px-6">
          <div>
            <h2 id="product-form-title" className="font-editorial text-xl font-bold text-[#0B3825] sm:text-2xl">
              {isEditing ? `Edit Product — ${editingProduct?.name}` : "Add New Product"}
            </h2>
            <p className="text-xs text-[#68736B]">
              Upload packaging images, configure pack weights &amp; pricing, and save directly to the live catalogue.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close product form"
            className="rounded-lg p-2 text-[#68736B] hover:bg-[#E5DFD2]/60 hover:text-[#202B23]"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Scrollable Body */}
        <form onSubmit={handleSubmit} className="flex-1 space-y-6 overflow-y-auto px-5 py-5 sm:px-6">
          {formError && (
            <div className="rounded-xl border border-[#801D35]/40 bg-[#FDF2F4] px-4 py-3 text-xs font-medium text-[#801D35]">
              {formError}
            </div>
          )}

          {/* Basic Info */}
          <section className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold text-[#0B3825]">Product Name *</label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => {
                  const val = e.target.value;
                  setName(val);
                  if (!slugTouched && !isEditing) setSlug(toSlug(val));
                }}
                placeholder="e.g. Homemade Garlic Pickle"
                className="w-full rounded-lg border border-[#E5DFD2] bg-white px-3 py-2 text-sm outline-none focus:border-[#0B3825]"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-[#0B3825]">URL Slug *</label>
              <input
                type="text"
                required
                value={slug}
                onChange={(e) => {
                  setSlugTouched(true);
                  setSlug(toSlug(e.target.value));
                }}
                placeholder="homemade-garlic-pickle"
                className="w-full rounded-lg border border-[#E5DFD2] bg-white px-3 py-2 font-mono text-sm outline-none focus:border-[#0B3825]"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-[#0B3825]">Category *</label>
              <select
                required
                value={categoryId}
                onChange={(e) => setCategoryId(e.target.value)}
                className="w-full rounded-lg border border-[#E5DFD2] bg-white px-3 py-2 text-sm outline-none focus:border-[#0B3825]"
              >
                <option value="">Select Category...</option>
                {categories.map((cat) => (
                  <option key={cat.id} value={cat.id}>
                    {cat.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-[#0B3825]">Compliance Status</label>
              <select
                value={complianceReviewStatus}
                onChange={(e) => setComplianceReviewStatus(e.target.value)}
                className="w-full rounded-lg border border-[#E5DFD2] bg-white px-3 py-2 text-sm outline-none focus:border-[#0B3825]"
              >
                <option value="Approved">Approved</option>
                <option value="PendingClientApproval">Pending Client Approval</option>
                <option value="Draft">Draft</option>
              </select>
            </div>

            <div className="sm:col-span-2">
              <label className="mb-1 block text-xs font-semibold text-[#0B3825]">Short Description *</label>
              <input
                type="text"
                required
                value={shortDescription}
                onChange={(e) => setShortDescription(e.target.value)}
                placeholder="1-line summary shown on product cards"
                className="w-full rounded-lg border border-[#E5DFD2] bg-white px-3 py-2 text-sm outline-none focus:border-[#0B3825]"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="mb-1 block text-xs font-semibold text-[#0B3825]">Full Description *</label>
              <textarea
                rows={3}
                required
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Detailed description of ingredients, preparation, and taste notes..."
                className="w-full rounded-lg border border-[#E5DFD2] bg-white px-3 py-2 text-sm outline-none focus:border-[#0B3825]"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-[#0B3825]">Shelf Life</label>
              <input
                type="text"
                value={shelfLife}
                onChange={(e) => setShelfLife(e.target.value)}
                placeholder="e.g. 6 months from packing"
                className="w-full rounded-lg border border-[#E5DFD2] bg-white px-3 py-2 text-sm outline-none focus:border-[#0B3825]"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-[#0B3825]">Storage Instructions</label>
              <input
                type="text"
                value={storageInstructions}
                onChange={(e) => setStorageInstructions(e.target.value)}
                placeholder="Store in a cool, dry place"
                className="w-full rounded-lg border border-[#E5DFD2] bg-white px-3 py-2 text-sm outline-none focus:border-[#0B3825]"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="mb-1 block text-xs font-semibold text-[#0B3825]">How to Use / Serving Ideas</label>
              <input
                type="text"
                value={howToUse}
                onChange={(e) => setHowToUse(e.target.value)}
                placeholder="Serve with hot rice, dosa, chapathi..."
                className="w-full rounded-lg border border-[#E5DFD2] bg-white px-3 py-2 text-sm outline-none focus:border-[#0B3825]"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-[#0B3825]">Manufacturer / Packer Details</label>
              <input
                type="text"
                value={manufacturerDetails}
                onChange={(e) => setManufacturerDetails(e.target.value)}
                placeholder="Moksha Harvest, Karnataka"
                className="w-full rounded-lg border border-[#E5DFD2] bg-white px-3 py-2 text-sm outline-none focus:border-[#0B3825]"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-[#0B3825]">Compliance Notes</label>
              <input
                type="text"
                value={complianceNotes}
                onChange={(e) => setComplianceNotes(e.target.value)}
                placeholder="Optional FSSAI / label note"
                className="w-full rounded-lg border border-[#E5DFD2] bg-white px-3 py-2 text-sm outline-none focus:border-[#0B3825]"
              />
            </div>
          </section>

          {/* Flags */}
          <section className="flex flex-wrap gap-4 rounded-xl border border-[#E5DFD2] bg-white p-3.5 text-xs font-medium">
            {[
              { label: "Published (Active)", checked: isActive, set: setIsActive },
              { label: "Featured", checked: isFeatured, set: setIsFeatured },
              { label: "Best Seller", checked: isBestSeller, set: setIsBestSeller },
              { label: "100% Vegetarian", checked: isVegetarian, set: setIsVegetarian },
              { label: "Draft", checked: isDraft, set: setIsDraft },
            ].map((flag) => (
              <label key={flag.label} className="inline-flex cursor-pointer items-center gap-2">
                <input
                  type="checkbox"
                  checked={flag.checked}
                  onChange={(e) => flag.set(e.target.checked)}
                />
                <span>{flag.label}</span>
              </label>
            ))}
          </section>

          {/* Product Images */}
          <section className="space-y-3 rounded-xl border border-[#E5DFD2] bg-white p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="font-editorial text-base font-bold text-[#0B3825]">Product Images</h3>
                <p className="text-[11px] text-[#68736B]">
                  Upload JPG, PNG, or WebP (max 5 MB) — validated by magic bytes — or paste an image URL.
                </p>
              </div>
              <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-[#0B3825] px-3 py-2 text-xs font-semibold text-[#F8F3E7] hover:bg-[#07281A]">
                <Upload className="h-3.5 w-3.5" />
                {uploading ? "Uploading..." : "Upload Image"}
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  className="hidden"
                  disabled={uploading}
                  onChange={handleFileUpload}
                />
              </label>
            </div>

            <div className="flex gap-2">
              <input
                type="text"
                value={manualImageUrl}
                onChange={(e) => setManualImageUrl(e.target.value)}
                placeholder="/images/products/my-product.jpg or https://..."
                className="flex-1 rounded-lg border border-[#E5DFD2] px-3 py-2 text-xs outline-none focus:border-[#0B3825]"
              />
              <button
                type="button"
                onClick={handleAddManualImage}
                className="inline-flex items-center gap-1 rounded-lg border border-[#0B3825] px-3 py-2 text-xs font-semibold text-[#0B3825] hover:bg-[#0B3825]/5"
              >
                <ImagePlus className="h-3.5 w-3.5" /> Add URL
              </button>
            </div>

            {images.length > 0 && (
              <div className="grid grid-cols-2 gap-3 pt-1 sm:grid-cols-4">
                {images.map((img, idx) => (
                  <div key={`${img.imageUrl}-${idx}`} className="rounded-lg border border-[#E5DFD2] bg-[#FCF9F2] p-2">
                    <div className="relative aspect-square overflow-hidden rounded-md bg-white">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={resolveImagePreview(img.imageUrl)}
                        alt={img.altText || "Product preview"}
                        className="h-full w-full object-cover"
                      />
                      <button
                        type="button"
                        aria-label="Remove image"
                        onClick={() => setImages((prev) => prev.filter((_, i) => i !== idx))}
                        className="absolute right-1 top-1 rounded-full bg-white/90 p-1 text-[#801D35] shadow-xs"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                    <label className="mt-2 flex cursor-pointer items-center gap-1.5 text-[11px] font-medium text-[#0B3825]">
                      <input
                        type="radio"
                        name="primaryProductImage"
                        checked={img.isPrimary}
                        onChange={() =>
                          setImages((prev) =>
                            prev.map((x, i) => ({ ...x, isPrimary: i === idx }))
                          )
                        }
                      />
                      Primary
                    </label>
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* Variants */}
          <section className="space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="font-editorial text-base font-bold text-[#0B3825]">
                Pack Variants &amp; Pricing ({variants.length})
              </h3>
              <button
                type="button"
                onClick={() => setVariants((prev) => [...prev, { ...DEFAULT_VARIANT }])}
                className="inline-flex items-center gap-1 rounded-lg border border-[#0B3825] px-3 py-1.5 text-xs font-semibold text-[#0B3825] hover:bg-[#0B3825]/5"
              >
                <Plus className="h-3.5 w-3.5" /> Add Variant
              </button>
            </div>

            <div className="space-y-3">
              {variants.map((v, idx) => (
                <div key={v.id ?? `new-${idx}`} className="rounded-xl border border-[#E5DFD2] bg-white p-3.5">
                  <div className="grid gap-2.5 sm:grid-cols-6">
                    <div className="sm:col-span-2">
                      <label className="mb-0.5 block text-[11px] font-semibold text-[#68736B]">SKU *</label>
                      <input
                        type="text"
                        required
                        value={v.sku}
                        onChange={(e) => updateVariant(idx, { sku: e.target.value })}
                        placeholder="MH-GAR-250"
                        className="w-full rounded-lg border border-[#E5DFD2] px-2.5 py-1.5 font-mono text-xs"
                      />
                    </div>
                    <div>
                      <label className="mb-0.5 block text-[11px] font-semibold text-[#68736B]">Label *</label>
                      <input
                        type="text"
                        required
                        value={v.variantLabel}
                        onChange={(e) => updateVariant(idx, { variantLabel: e.target.value })}
                        placeholder="250g"
                        className="w-full rounded-lg border border-[#E5DFD2] px-2.5 py-1.5 text-xs"
                      />
                    </div>
                    <div>
                      <label className="mb-0.5 block text-[11px] font-semibold text-[#68736B]">Weight</label>
                      <input
                        type="number"
                        step="0.01"
                        min="0.01"
                        value={v.weight}
                        onChange={(e) => updateVariant(idx, { weight: Number(e.target.value) })}
                        className="w-full rounded-lg border border-[#E5DFD2] px-2.5 py-1.5 text-xs"
                      />
                    </div>
                    <div>
                      <label className="mb-0.5 block text-[11px] font-semibold text-[#68736B]">Unit</label>
                      <select
                        value={v.weightUnit}
                        onChange={(e) => updateVariant(idx, { weightUnit: e.target.value })}
                        className="w-full rounded-lg border border-[#E5DFD2] px-2 py-1.5 text-xs"
                      >
                        <option value="G">g</option>
                        <option value="Kg">kg</option>
                        <option value="Ml">ml</option>
                        <option value="L">L</option>
                        <option value="Pc">pc</option>
                      </select>
                    </div>
                    <div>
                      <label className="mb-0.5 block text-[11px] font-semibold text-[#68736B]">Packaging</label>
                      <select
                        value={v.packagingType}
                        onChange={(e) => updateVariant(idx, { packagingType: e.target.value })}
                        className="w-full rounded-lg border border-[#E5DFD2] px-2 py-1.5 text-xs"
                      >
                        <option value="StandUpPouch">Stand-Up Pouch</option>
                        <option value="GlassJar">Glass Jar</option>
                        <option value="Box">Box</option>
                        <option value="Bottle">Bottle</option>
                      </select>
                    </div>

                    <div>
                      <label className="mb-0.5 block text-[11px] font-semibold text-[#68736B]">MRP (₹) *</label>
                      <input
                        type="number"
                        min="1"
                        step="0.01"
                        required
                        value={v.mrp}
                        onChange={(e) => updateVariant(idx, { mrp: Number(e.target.value) })}
                        className="w-full rounded-lg border border-[#E5DFD2] px-2.5 py-1.5 text-xs"
                      />
                    </div>
                    <div>
                      <label className="mb-0.5 block text-[11px] font-semibold text-[#68736B]">Price (₹) *</label>
                      <input
                        type="number"
                        min="1"
                        step="0.01"
                        required
                        value={v.sellingPrice}
                        onChange={(e) => updateVariant(idx, { sellingPrice: Number(e.target.value) })}
                        className="w-full rounded-lg border border-[#E5DFD2] px-2.5 py-1.5 text-xs"
                      />
                    </div>
                    <div>
                      <label className="mb-0.5 block text-[11px] font-semibold text-[#68736B]">GST %</label>
                      <input
                        type="number"
                        min="0"
                        max="28"
                        step="0.5"
                        value={v.taxRatePercent}
                        onChange={(e) => updateVariant(idx, { taxRatePercent: Number(e.target.value) })}
                        className="w-full rounded-lg border border-[#E5DFD2] px-2.5 py-1.5 text-xs"
                      />
                    </div>
                    <div>
                      <label className="mb-0.5 block text-[11px] font-semibold text-[#68736B]">
                        {v.id ? "Stock (see Inventory)" : "Initial Stock"}
                      </label>
                      <input
                        type="number"
                        min="0"
                        disabled={Boolean(v.id)}
                        value={v.id ? (v.availableStock ?? 0) : (v.initialStock ?? 0)}
                        onChange={(e) => updateVariant(idx, { initialStock: Number(e.target.value) })}
                        className="w-full rounded-lg border border-[#E5DFD2] px-2.5 py-1.5 text-xs disabled:bg-[#F8F3E7]"
                      />
                    </div>
                    <div className="flex items-end gap-2 sm:col-span-2">
                      <label className="inline-flex items-center gap-1.5 text-xs font-medium">
                        <input
                          type="checkbox"
                          checked={v.isActive}
                          onChange={(e) => updateVariant(idx, { isActive: e.target.checked })}
                        />
                        Active
                      </label>
                      {!v.id && variants.length > 1 && (
                        <button
                          type="button"
                          onClick={() => setVariants((prev) => prev.filter((_, i) => i !== idx))}
                          className="ml-auto inline-flex items-center gap-1 rounded-lg border border-[#801D35]/30 px-2.5 py-1 text-xs font-semibold text-[#801D35] hover:bg-[#FDF2F4]"
                        >
                          <Trash2 className="h-3.5 w-3.5" /> Remove
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </section>

          {/* Footer Submit Row */}
          <div className="flex flex-wrap items-center justify-end gap-3 border-t border-[#E5DFD2] pt-4">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-[#E5DFD2] bg-white px-5 py-2.5 text-xs font-semibold text-[#202B23] hover:border-[#0B3825]"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving || uploading}
              className="rounded-xl bg-[#0B3825] px-6 py-2.5 text-xs font-semibold text-[#F8F3E7] hover:bg-[#07281A] disabled:opacity-60"
            >
              {saving ? "Saving..." : isEditing ? "Save Changes" : "Create Product"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
