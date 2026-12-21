"use client";

import React, { useState } from "react";
import { MessageCircle, PackageCheck } from "lucide-react";
import { storefrontApi } from "@/services/storefrontService";
import { useCartUiStore } from "@/stores/useCartUiStore";
import { buildWhatsAppLink } from "@/lib/utils";

export default function BulkOrdersPage() {
  const { pushToast } = useCartUiStore();
  const [form, setForm] = useState({
    fullName: "",
    businessName: "",
    mobileNumber: "",
    email: "",
    cityState: "",
    productsRequired: "",
    estimatedQuantity: "",
    message: "",
  });
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      await storefrontApi.submitBulkEnquiry(form);
      pushToast("Bulk enquiry submitted", "Our wholesale team will contact you with a quotation.");
      setForm({
        fullName: "",
        businessName: "",
        mobileNumber: "",
        email: "",
        cityState: "",
        productsRequired: "",
        estimatedQuantity: "",
        message: "",
      });
    } catch (err) {
      pushToast("Submission failed", (err as Error).message, "error");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="mx-auto max-w-5xl px-4 py-12 sm:px-6 lg:px-8">
      <div className="rounded-2xl border border-[#E5DFD2] bg-[#FCF9F2] p-6 sm:p-10">
        <div className="flex flex-col justify-between gap-6 border-b border-[#E5DFD2] pb-6 md:flex-row md:items-center">
          <div>
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-[0.18em] text-[#71843C]">
              <PackageCheck className="h-4 w-4" /> Wholesale &amp; Institutional Supply
            </span>
            <h1 className="font-editorial mt-2 text-3xl font-bold text-[#0B3825] sm:text-4xl">
              Bulk Orders &amp; Wholesale Enquiries
            </h1>
            <p className="mt-2 max-w-2xl text-sm text-[#68736B]">
              Partner with Moksha Harvest for retail shelves, corporate gifting hampers, events,
              and hospitality kitchens across India.
            </p>
          </div>
          <a
            href={buildWhatsAppLink(
              "Hello Moksha Harvest! I would like to enquire about bulk orders for your products. Please share the available options and pricing."
            )}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex shrink-0 items-center gap-2 rounded-xl bg-[#0B3825] px-5 py-3 text-sm font-semibold text-[#F8F3E7]"
          >
            <MessageCircle className="h-4 w-4 text-[#C89B3C]" /> WhatsApp Bulk Desk
          </a>
        </div>

        <form onSubmit={handleSubmit} className="mt-6 grid gap-4 sm:grid-cols-2">
          <input required placeholder="Full Name *" value={form.fullName} onChange={(e) => setForm({ ...form, fullName: e.target.value })} className="rounded-xl border border-[#E5DFD2] bg-white px-4 py-2.5 text-sm" />
          <input placeholder="Business / Store Name" value={form.businessName} onChange={(e) => setForm({ ...form, businessName: e.target.value })} className="rounded-xl border border-[#E5DFD2] bg-white px-4 py-2.5 text-sm" />
          <input required placeholder="10-Digit Indian Mobile Number *" value={form.mobileNumber} onChange={(e) => setForm({ ...form, mobileNumber: e.target.value })} className="rounded-xl border border-[#E5DFD2] bg-white px-4 py-2.5 text-sm" />
          <input required type="email" placeholder="Email Address *" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} className="rounded-xl border border-[#E5DFD2] bg-white px-4 py-2.5 text-sm" />
          <input required placeholder="City & State *" value={form.cityState} onChange={(e) => setForm({ ...form, cityState: e.target.value })} className="rounded-xl border border-[#E5DFD2] bg-white px-4 py-2.5 text-sm" />
          <input required placeholder="Estimated Quantity (e.g. 25 kg / 100 packs) *" value={form.estimatedQuantity} onChange={(e) => setForm({ ...form, estimatedQuantity: e.target.value })} className="rounded-xl border border-[#E5DFD2] bg-white px-4 py-2.5 text-sm" />
          <input required placeholder="Products Required (e.g. Mango Pickle, Ragi Millets Malt) *" value={form.productsRequired} onChange={(e) => setForm({ ...form, productsRequired: e.target.value })} className="rounded-xl border border-[#E5DFD2] bg-white px-4 py-2.5 text-sm sm:col-span-2" />
          <textarea rows={4} placeholder="Additional requirements or delivery timeline..." value={form.message} onChange={(e) => setForm({ ...form, message: e.target.value })} className="rounded-xl border border-[#E5DFD2] bg-white px-4 py-2.5 text-sm sm:col-span-2" />
          <div className="sm:col-span-2">
            <button type="submit" disabled={loading} className="rounded-xl bg-[#0B3825] px-8 py-3 text-sm font-semibold text-[#F8F3E7]">
              {loading ? "Submitting..." : "Submit Bulk Enquiry"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
