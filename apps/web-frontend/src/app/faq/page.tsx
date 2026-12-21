import React from "react";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Frequently Asked Questions",
  description: "FAQs about Moksha Harvest products, bulk orders, delivery, and payments.",
};

const FAQS = [
  {
    q: "Are Moksha Harvest products available for bulk and wholesale orders?",
    a: "Yes! Bulk and wholesale orders are available across India. You can submit our Bulk Orders form or message us directly on WhatsApp at +91 9482893969.",
  },
  {
    q: "How do I check if delivery is available at my PIN code?",
    a: "Every product page and the checkout screen includes a 6-digit Indian PIN code checker showing estimated delivery timelines, shipping rates, and Cash on Delivery eligibility.",
  },
  {
    q: "Which allergens are present in Ragi Millets Malt and Chutney Powders?",
    a: "Ragi Millets Malt contains Wheat, Barley, Soyabean, and Sesame among its 15 ingredients. Groundnut Chutney Powder contains Groundnuts (Peanuts). Full allergen declarations are displayed on each product detail page.",
  },
  {
    q: "Which payment methods are accepted?",
    a: "We support Razorpay (UPI, Credit/Debit Cards, NetBanking, Wallets) and Cash on Delivery where enabled for your delivery PIN code.",
  },
];

export default function FaqPage() {
  return (
    <div className="mx-auto max-w-4xl px-4 py-12 sm:px-6">
      <h1 className="font-editorial text-4xl font-bold text-[#0B3825]">Frequently Asked Questions</h1>
      <div className="mt-8 space-y-4">
        {FAQS.map((item) => (
          <div key={item.q} className="rounded-2xl border border-[#E5DFD2] bg-[#FCF9F2] p-6">
            <h2 className="font-editorial text-xl font-bold text-[#0B3825]">{item.q}</h2>
            <p className="mt-2 text-sm leading-relaxed text-[#68736B]">{item.a}</p>
          </div>
        ))}
      </div>
    </div>
  );
}
