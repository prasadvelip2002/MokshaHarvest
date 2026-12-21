"use client";

import React, { useState } from "react";
import { MessageCircle, Phone } from "lucide-react";
import { InstagramIcon } from "@/components/icons/BrandIcons";
import { storefrontApi } from "@/services/storefrontService";
import { usePublicSettings } from "@/hooks/useCartWishlist";
import { useCartUiStore } from "@/stores/useCartUiStore";
import { buildWhatsAppLink } from "@/lib/utils";

export default function ContactPage() {
  const { data: settings } = usePublicSettings();
  const { pushToast } = useCartUiStore();
  const [form, setForm] = useState({ fullName: "", email: "", phone: "", subject: "", message: "" });
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      await storefrontApi.submitContact(form);
      pushToast("Message sent", "Thank you for reaching out. We will respond soon.");
      setForm({ fullName: "", email: "", phone: "", subject: "", message: "" });
    } catch (err) {
      pushToast("Submission failed", (err as Error).message, "error");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6 lg:px-8">
      <div className="grid gap-10 lg:grid-cols-12">
        <div className="lg:col-span-5">
          <span className="text-xs font-semibold uppercase tracking-[0.18em] text-[#71843C]">Get in Touch</span>
          <h1 className="font-editorial mt-2 text-4xl font-bold text-[#0B3825]">Contact Moksha Harvest</h1>
          <p className="mt-3 text-sm leading-relaxed text-[#68736B]">
            Questions about our homemade pickles, chutney powders, delivery PIN codes, or bulk
            orders? Reach us directly on WhatsApp or send an enquiry below.
          </p>

          <div className="mt-6 space-y-4 rounded-2xl border border-[#E5DFD2] bg-[#FCF9F2] p-6 text-sm">
            <div className="flex items-center gap-3">
              <Phone className="h-5 w-5 text-[#0B3825]" />
              <span>{settings?.whatsAppNumber || "+91 8073848154"}</span>
            </div>
            <div className="flex items-center gap-3">
              <InstagramIcon className="h-5 w-5 text-[#0B3825]" />
              <a href="https://www.instagram.com/moksha_harvest/" target="_blank" rel="noopener noreferrer" className="underline">
                @moksha_harvest
              </a>
            </div>
            {settings?.supportEmail && <div><strong>Email:</strong> {settings.supportEmail}</div>}
            {settings?.businessAddress && <div><strong>Address:</strong> {settings.businessAddress}</div>}

            <a
              href={buildWhatsAppLink("Hello Moksha Harvest! I would like to connect with customer support.")}
              target="_blank"
              rel="noopener noreferrer"
              className="mt-3 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#0B3825] px-5 py-3 text-sm font-semibold text-[#F8F3E7]"
            >
              <MessageCircle className="h-4 w-4 text-[#C89B3C]" /> Chat on WhatsApp
            </a>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4 rounded-2xl border border-[#E5DFD2] bg-[#FCF9F2] p-6 sm:p-8 lg:col-span-7">
          <h2 className="font-editorial text-2xl font-bold text-[#0B3825]">Send an Enquiry</h2>
          <div className="grid gap-4 sm:grid-cols-2">
            <input required placeholder="Full Name *" value={form.fullName} onChange={(e) => setForm({ ...form, fullName: e.target.value })} className="rounded-xl border border-[#E5DFD2] bg-white px-4 py-2.5 text-sm" />
            <input required type="email" placeholder="Email Address *" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} className="rounded-xl border border-[#E5DFD2] bg-white px-4 py-2.5 text-sm" />
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <input placeholder="Phone / WhatsApp" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} className="rounded-xl border border-[#E5DFD2] bg-white px-4 py-2.5 text-sm" />
            <input required placeholder="Subject *" value={form.subject} onChange={(e) => setForm({ ...form, subject: e.target.value })} className="rounded-xl border border-[#E5DFD2] bg-white px-4 py-2.5 text-sm" />
          </div>
          <textarea required minLength={10} rows={5} placeholder="Your message *" value={form.message} onChange={(e) => setForm({ ...form, message: e.target.value })} className="w-full rounded-xl border border-[#E5DFD2] bg-white px-4 py-2.5 text-sm" />
          <button type="submit" disabled={loading} className="rounded-xl bg-[#0B3825] px-6 py-3 text-sm font-semibold text-[#F8F3E7]">
            {loading ? "Sending..." : "Submit Message"}
          </button>
        </form>
      </div>
    </div>
  );
}
