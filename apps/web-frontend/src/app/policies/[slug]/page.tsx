import React from "react";
import type { Metadata } from "next";
import Link from "next/link";

const POLICIES: Record<string, { title: string; sections: Array<{ heading: string; body: string }> }> = {
  "shipping-policy": {
    title: "Shipping Policy",
    sections: [
      { heading: "Dispatch & Delivery Timelines", body: "Orders are processed and dispatched from our facility within configurable business days. Estimated delivery across Karnataka & South India is typically 2–4 business days, and 4–7 business days pan-India depending on courier serviceability." },
      { heading: "Shipping Charges", body: "Shipping charges and free-shipping thresholds are calculated dynamically at checkout based on your delivery PIN code, order subtotal, and weight, as configured by Moksha Harvest." },
    ],
  },
  "return-and-refund-policy": {
    title: "Return & Refund Policy",
    sections: [
      { heading: "Food Safety & Return Eligibility", body: "Due to the perishable and food-grade nature of homemade pickles, chutney powders, healthy powders, freeze-dried fruits, and millets, opened packs cannot be returned unless damaged, defective, or incorrect upon delivery." },
      { heading: "Refund Processing", body: "Approved refunds for online Razorpay orders are initiated back to the original payment method through Razorpay. You can submit a return request directly from your Customer Account dashboard." },
    ],
  },
  "cancellation-policy": {
    title: "Cancellation Policy",
    sections: [
      { heading: "Before Dispatch", body: "Orders in Pending Payment or Confirmed status (prior to packing/shipment) may be cancelled directly from your My Orders page or by contacting customer support on WhatsApp." },
      { heading: "After Dispatch", body: "Once an order has been shipped, cancellations are no longer permitted and the Return Policy applies upon delivery if eligible." },
    ],
  },
  "privacy-policy": {
    title: "Privacy Policy",
    sections: [
      { heading: "Information We Collect", body: "We collect only the customer name, phone number, email, and delivery addresses required to process orders, send requested order notifications, and provide support." },
      { heading: "Payment Security & Consent", body: "We never store card numbers or CVVs. Online payments are handled by Razorpay with server-side signature verification. Promotional emails and WhatsApp notifications require explicit opt-in consent." },
    ],
  },
  "terms-and-conditions": {
    title: "Terms & Conditions",
    sections: [
      { heading: "Product Information", body: "All product descriptions, ingredients, allergen declarations, and pricing are displayed transparently prior to checkout. Regulatory details such as FSSAI licence, GSTIN, and manufacturer address are configurable by the business owner before commercial launch." },
    ],
  },
};

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  return { title: POLICIES[slug]?.title || "Policy" };
}

export default async function PolicyPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const policy = POLICIES[slug];

  if (!policy) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-16 text-center">
        <h1 className="font-editorial text-2xl font-bold text-[#0B3825]">Policy Not Found</h1>
        <Link href="/" className="mt-4 inline-block text-sm font-semibold text-[#0B3825] underline">Return Home</Link>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-4xl px-4 py-12 sm:px-6">
      <div className="rounded-2xl border border-[#E5DFD2] bg-[#FCF9F2] p-6 sm:p-10">
        <h1 className="font-editorial text-3xl font-bold text-[#0B3825]">{policy.title}</h1>
        <p className="mt-2 text-xs text-[#68736B]">
          Configurable store policy for Moksha Harvest — review and tailor to final commercial terms before launch.
        </p>
        <div className="mt-6 space-y-6">
          {policy.sections.map((s) => (
            <section key={s.heading}>
              <h2 className="font-editorial text-xl font-bold text-[#0B3825]">{s.heading}</h2>
              <p className="mt-2 text-sm leading-relaxed text-[#202B23]">{s.body}</p>
            </section>
          ))}
        </div>
      </div>
    </div>
  );
}
