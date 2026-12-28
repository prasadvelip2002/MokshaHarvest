"use client";

import React, { useEffect, useState } from "react";
import Script from "next/script";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { CheckCircle2, CreditCard, Lock, MapPin, ShieldCheck, Truck } from "lucide-react";
import { storefrontApi } from "@/services/storefrontService";
import { useCart, usePublicSettings } from "@/hooks/useCartWishlist";
import { useAuthStore } from "@/stores/useAuthStore";
import { useCartUiStore } from "@/stores/useCartUiStore";
import { formatInr } from "@/lib/utils";

const checkoutSchema = z.object({
  fullName: z.string().min(2, "Full name is required"),
  mobileNumber: z.string().regex(/^(\+91[\-\s]?)?[6-9]\d{9}$/, "Enter a valid 10-digit Indian mobile number"),
  email: z.string().email("Enter a valid email address"),
  addressLine1: z.string().min(5, "Street address is required"),
  addressLine2: z.string().optional(),
  landmark: z.string().optional(),
  city: z.string().min(2, "City is required"),
  district: z.string().min(2, "District is required"),
  state: z.string().min(2, "State is required"),
  pinCode: z.string().regex(/^[1-9][0-9]{5}$/, "Enter a valid 6-digit Indian PIN code"),
  addressType: z.enum(["Home", "Work", "Other"]),
  sameAsShipping: z.boolean(),
  paymentMethod: z.enum(["Razorpay", "CashOnDelivery"]),
  customerNotes: z.string().optional(),
  whatsAppOptIn: z.boolean(),
});

type CheckoutFormValues = z.infer<typeof checkoutSchema>;

declare global {
  interface Window {
    Razorpay?: new (options: Record<string, unknown>) => { open: () => void };
  }
}

export default function CheckoutPage() {
  const router = useRouter();
  const qc = useQueryClient();
  const { session } = useAuthStore();
  const { data: cart, isLoading: cartLoading } = useCart();
  const { data: settings } = usePublicSettings();
  const { pushToast } = useCartUiStore();

  const [submitting, setSubmitting] = useState(false);
  const [shippingInfo, setShippingInfo] = useState<{
    isServiceable: boolean;
    isCodAvailable: boolean;
    shippingCharge: number;
    estimatedDaysMin: number;
    estimatedDaysMax: number;
    message: string;
  } | null>(null);

  const { data: savedAddresses } = useQuery({
    queryKey: ["my-addresses"],
    queryFn: () => storefrontApi.getAddresses(),
    enabled: Boolean(session),
  });

  const {
    register,
    handleSubmit,
    watch,
    setValue,
    formState: { errors },
  } = useForm<CheckoutFormValues>({
    resolver: zodResolver(checkoutSchema),
    defaultValues: {
      fullName: session?.fullName ?? "",
      email: session?.email ?? "",
      mobileNumber: session?.phoneNumber ?? "",
      addressType: "Home",
      sameAsShipping: true,
      paymentMethod: "Razorpay",
      whatsAppOptIn: false,
    },
  });

  const pinCode = watch("pinCode");
  const stateVal = watch("state");
  const paymentMethod = watch("paymentMethod");

  useEffect(() => {
    if (session) {
      setValue("fullName", session.fullName);
      setValue("email", session.email);
      if (session.phoneNumber) setValue("mobileNumber", session.phoneNumber);
    }
  }, [session, setValue]);

  useEffect(() => {
    if (savedAddresses?.length) {
      const def = savedAddresses.find((a) => a.isDefaultShipping) ?? savedAddresses[0];
      setValue("fullName", def.fullName);
      setValue("mobileNumber", def.mobileNumber);
      setValue("email", def.email);
      setValue("addressLine1", def.addressLine1);
      setValue("addressLine2", def.addressLine2 ?? "");
      setValue("landmark", def.landmark ?? "");
      setValue("city", def.city);
      setValue("district", def.district);
      setValue("state", def.state);
      setValue("pinCode", def.pinCode);
    }
  }, [savedAddresses, setValue]);

  useEffect(() => {
    if (pinCode && /^[1-9][0-9]{5}$/.test(pinCode)) {
      storefrontApi
        .checkShipping(pinCode, stateVal, (cart?.subtotal ?? 0) - (cart?.discountAmount ?? 0))
        .then(setShippingInfo)
        .catch(() => {});
    }
  }, [pinCode, stateVal, cart?.subtotal, cart?.discountAmount]);

  const onSubmit = async (values: CheckoutFormValues) => {
    if (!cart || cart.items.length === 0) {
      pushToast("Cart is empty", "Add products before checking out.", "error");
      return;
    }

    setSubmitting(true);
    try {
      const placed = await storefrontApi.placeOrder({
        shippingAddress: {
          fullName: values.fullName,
          mobileNumber: values.mobileNumber,
          email: values.email,
          addressLine1: values.addressLine1,
          addressLine2: values.addressLine2 || undefined,
          landmark: values.landmark || undefined,
          city: values.city,
          district: values.district,
          state: values.state,
          pinCode: values.pinCode,
          country: "India",
          addressType: values.addressType,
          isDefaultShipping: true,
          isDefaultBilling: true,
        },
        sameAsShipping: values.sameAsShipping,
        paymentMethod: values.paymentMethod,
        couponCode: cart.appliedCouponCode ?? undefined,
        customerNotes: values.customerNotes,
        whatsAppOptIn: values.whatsAppOptIn,
      });

      await qc.invalidateQueries({ queryKey: ["cart"] });

      if (values.paymentMethod === "CashOnDelivery") {
        router.push(`/order-confirmation/${placed.orderId}?orderNumber=${encodeURIComponent(placed.orderNumber)}`);
        return;
      }

      // Razorpay online payment flow
      const rzpKey = placed.razorpayKeyId || process.env.NEXT_PUBLIC_RAZORPAY_KEY_ID;
      if (rzpKey && window.Razorpay && placed.razorpayOrderId && !placed.razorpayOrderId.startsWith("order_dev_")) {
        const options = {
          key: rzpKey,
          amount: Math.round(placed.totalAmount * 100),
          currency: placed.currency,
          name: "Moksha Harvest",
          description: `Order ${placed.orderNumber}`,
          order_id: placed.razorpayOrderId,
          prefill: {
            name: values.fullName,
            email: values.email,
            contact: values.mobileNumber,
          },
          theme: { color: "#0B3825" },
          modal: {
            ondismiss: () => {
              pushToast(
                "Payment window closed",
                `Order ${placed.orderNumber} is reserved as Pending Payment. You can retry or track it from My Orders.`,
                "info"
              );
            },
          },
          handler: async (response: {
            razorpay_order_id: string;
            razorpay_payment_id: string;
            razorpay_signature: string;
          }) => {
            try {
              await storefrontApi.verifyPayment({
                orderId: placed.orderId,
                razorpayOrderId: response.razorpay_order_id,
                razorpayPaymentId: response.razorpay_payment_id,
                razorpaySignature: response.razorpay_signature,
              });
              router.push(`/order-confirmation/${placed.orderId}?orderNumber=${encodeURIComponent(placed.orderNumber)}`);
            } catch (err) {
              pushToast("Payment verification failed", (err as Error).message, "error");
            }
          },
        };
        const rzp = new window.Razorpay(options);
        rzp.open();
      } else {
        // Razorpay keys not configured: never fake payment confirmation! Redirect to pending payment order screen
        pushToast(
          "Order reserved — Razorpay keys required",
          `Order ${placed.orderNumber} is reserved. Configure Razorpay merchant keys to complete live online payment.`,
          "info"
        );
        router.push(`/order-confirmation/${placed.orderId}?orderNumber=${encodeURIComponent(placed.orderNumber)}`);
      }
    } catch (err) {
      pushToast("Checkout failed", (err as Error).message, "error");
    } finally {
      setSubmitting(false);
    }
  };

  if (cartLoading) {
    return <div className="mx-auto max-w-6xl p-10 text-sm text-[#68736B]">Loading checkout...</div>;
  }

  if (!cart || cart.items.length === 0) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-16 text-center">
        <h1 className="font-editorial text-3xl font-bold text-[#0B3825]">Your basket is empty</h1>
        <p className="mt-2 text-sm text-[#68736B]">Add items to proceed to checkout.</p>
        <Link href="/shop" className="mt-6 inline-block rounded-xl bg-[#0B3825] px-6 py-3 text-sm font-semibold text-[#F8F3E7]">
          Browse Catalogue
        </Link>
      </div>
    );
  }

  const shippingCharge = shippingInfo?.shippingCharge ?? cart.shippingEstimate;
  const finalTotal = Math.max(0, cart.subtotal - cart.discountAmount) + shippingCharge;

  return (
    <>
      <Script src="https://checkout.razorpay.com/v1/checkout.js" strategy="afterInteractive" />

      <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
        <div className="mb-8 flex flex-col justify-between gap-2 border-b border-[#E5DFD2] pb-4 sm:flex-row sm:items-center">
          <div>
            <h1 className="font-editorial text-3xl font-bold text-[#0B3825]">Secure Checkout</h1>
            <p className="text-xs text-[#68736B]">
              {session ? `Signed in as ${session.email}` : "Guest checkout supported — or sign in to use saved addresses"}
            </p>
          </div>
          <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0B3825]">
            <Lock className="h-4 w-4 text-[#C89B3C]" /> Server-Validated Pricing &amp; Inventory
          </span>
        </div>

        <form onSubmit={handleSubmit(onSubmit)} className="grid gap-8 lg:grid-cols-12">
          {/* Left Form */}
          <div className="space-y-6 lg:col-span-7">
            {/* Saved Addresses */}
            {savedAddresses && savedAddresses.length > 0 && (
              <div className="rounded-2xl border border-[#E5DFD2] bg-[#FCF9F2] p-5">
                <h2 className="font-editorial text-lg font-bold text-[#0B3825]">Saved Addresses</h2>
                <div className="mt-3 grid gap-3 sm:grid-cols-2">
                  {savedAddresses.map((addr) => (
                    <button
                      key={addr.id}
                      type="button"
                      onClick={() => {
                        setValue("fullName", addr.fullName);
                        setValue("mobileNumber", addr.mobileNumber);
                        setValue("email", addr.email);
                        setValue("addressLine1", addr.addressLine1);
                        setValue("addressLine2", addr.addressLine2 ?? "");
                        setValue("landmark", addr.landmark ?? "");
                        setValue("city", addr.city);
                        setValue("district", addr.district);
                        setValue("state", addr.state);
                        setValue("pinCode", addr.pinCode);
                      }}
                      className="rounded-xl border border-[#E5DFD2] bg-white p-3 text-left text-xs hover:border-[#0B3825]"
                    >
                      <div className="font-semibold text-[#0B3825]">{addr.fullName} ({addr.addressType})</div>
                      <div className="mt-1 text-[#68736B]">
                        {addr.addressLine1}, {addr.city}, {addr.state} - {addr.pinCode}
                      </div>
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Shipping Address */}
            <div className="rounded-2xl border border-[#E5DFD2] bg-[#FCF9F2] p-6">
              <div className="mb-4 flex items-center gap-2">
                <MapPin className="h-5 w-5 text-[#0B3825]" />
                <h2 className="font-editorial text-xl font-bold text-[#0B3825]">
                  Customer &amp; Shipping Address
                </h2>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-semibold">Full Name *</label>
                  <input {...register("fullName")} className="w-full rounded-lg border border-[#E5DFD2] bg-white px-3 py-2.5 text-sm" />
                  {errors.fullName && <p className="mt-1 text-xs text-[#801D35]">{errors.fullName.message}</p>}
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold">Mobile Number (India) *</label>
                  <input {...register("mobileNumber")} placeholder="9876543210" className="w-full rounded-lg border border-[#E5DFD2] bg-white px-3 py-2.5 text-sm" />
                  {errors.mobileNumber && <p className="mt-1 text-xs text-[#801D35]">{errors.mobileNumber.message}</p>}
                </div>
                <div className="sm:col-span-2">
                  <label className="mb-1 block text-xs font-semibold">Email Address *</label>
                  <input {...register("email")} type="email" className="w-full rounded-lg border border-[#E5DFD2] bg-white px-3 py-2.5 text-sm" />
                  {errors.email && <p className="mt-1 text-xs text-[#801D35]">{errors.email.message}</p>}
                </div>
                <div className="sm:col-span-2">
                  <label className="mb-1 block text-xs font-semibold">Address Line 1 *</label>
                  <input {...register("addressLine1")} placeholder="House/Flat No., Building, Street" className="w-full rounded-lg border border-[#E5DFD2] bg-white px-3 py-2.5 text-sm" />
                  {errors.addressLine1 && <p className="mt-1 text-xs text-[#801D35]">{errors.addressLine1.message}</p>}
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold">Address Line 2</label>
                  <input {...register("addressLine2")} className="w-full rounded-lg border border-[#E5DFD2] bg-white px-3 py-2.5 text-sm" />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold">Landmark</label>
                  <input {...register("landmark")} className="w-full rounded-lg border border-[#E5DFD2] bg-white px-3 py-2.5 text-sm" />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold">City *</label>
                  <input {...register("city")} className="w-full rounded-lg border border-[#E5DFD2] bg-white px-3 py-2.5 text-sm" />
                  {errors.city && <p className="mt-1 text-xs text-[#801D35]">{errors.city.message}</p>}
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold">District *</label>
                  <input {...register("district")} className="w-full rounded-lg border border-[#E5DFD2] bg-white px-3 py-2.5 text-sm" />
                  {errors.district && <p className="mt-1 text-xs text-[#801D35]">{errors.district.message}</p>}
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold">State *</label>
                  <input {...register("state")} placeholder="Karnataka" className="w-full rounded-lg border border-[#E5DFD2] bg-white px-3 py-2.5 text-sm" />
                  {errors.state && <p className="mt-1 text-xs text-[#801D35]">{errors.state.message}</p>}
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold">PIN Code *</label>
                  <input {...register("pinCode")} maxLength={6} placeholder="560001" className="w-full rounded-lg border border-[#E5DFD2] bg-white px-3 py-2.5 text-sm" />
                  {errors.pinCode && <p className="mt-1 text-xs text-[#801D35]">{errors.pinCode.message}</p>}
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold">Address Type</label>
                  <select {...register("addressType")} className="w-full rounded-lg border border-[#E5DFD2] bg-white px-3 py-2.5 text-sm">
                    <option value="Home">Home</option>
                    <option value="Work">Work</option>
                    <option value="Other">Other</option>
                  </select>
                </div>
              </div>

              {shippingInfo && (
                <div className={`mt-4 flex items-start gap-2 rounded-xl p-3 text-xs ${shippingInfo.isServiceable ? "bg-[#0B3825]/8 text-[#0B3825]" : "bg-[#FDF2F4] text-[#801D35]"}`}>
                  <Truck className="mt-0.5 h-4 w-4 shrink-0" />
                  <span>{shippingInfo.message}</span>
                </div>
              )}

              <label className="mt-4 flex items-center gap-2 text-xs text-[#202B23]">
                <input type="checkbox" {...register("whatsAppOptIn")} />
                <span>Receive automated order &amp; shipping updates via WhatsApp (Opt-in).</span>
              </label>
            </div>

            {/* Payment Method */}
            <div className="rounded-2xl border border-[#E5DFD2] bg-[#FCF9F2] p-6">
              <div className="mb-4 flex items-center gap-2">
                <CreditCard className="h-5 w-5 text-[#0B3825]" />
                <h2 className="font-editorial text-xl font-bold text-[#0B3825]">Payment Method</h2>
              </div>

              <div className="space-y-3">
                <label className={`flex cursor-pointer items-start gap-3 rounded-xl border p-4 ${paymentMethod === "Razorpay" ? "border-[#0B3825] bg-white" : "border-[#E5DFD2] bg-white/60"}`}>
                  <input type="radio" value="Razorpay" {...register("paymentMethod")} className="mt-1" />
                  <div>
                    <div className="text-sm font-bold text-[#0B3825]">
                      Pay Online via Razorpay (UPI, Credit/Debit Card, NetBanking, Wallets)
                    </div>
                    <p className="mt-0.5 text-xs text-[#68736B]">
                      Encrypted checkout with server-side HMAC signature verification. Requires live
                      or test Razorpay merchant keys configured on the server; otherwise orders are
                      saved as Pending Payment until verified.
                    </p>
                  </div>
                </label>

                {(settings?.codEnabled ?? true) && (shippingInfo?.isCodAvailable ?? true) && (
                  <label className={`flex cursor-pointer items-start gap-3 rounded-xl border p-4 ${paymentMethod === "CashOnDelivery" ? "border-[#0B3825] bg-white" : "border-[#E5DFD2] bg-white/60"}`}>
                    <input type="radio" value="CashOnDelivery" {...register("paymentMethod")} className="mt-1" />
                    <div>
                      <div className="text-sm font-bold text-[#0B3825]">Cash on Delivery (COD)</div>
                      <p className="mt-0.5 text-xs text-[#68736B]">
                        Pay via cash or UPI at the time of doorstep delivery.
                      </p>
                    </div>
                  </label>
                )}
              </div>

              <div className="mt-4">
                <label className="mb-1 block text-xs font-semibold">Order Notes (Optional)</label>
                <textarea {...register("customerNotes")} rows={2} placeholder="Delivery instructions or gift note..." className="w-full rounded-lg border border-[#E5DFD2] bg-white px-3 py-2 text-sm" />
              </div>
            </div>
          </div>

          {/* Order Summary */}
          <aside className="rounded-2xl border border-[#E5DFD2] bg-[#FCF9F2] p-6 lg:col-span-5 lg:self-start">
            <h2 className="font-editorial text-xl font-bold text-[#0B3825]">Order Summary</h2>
            <div className="mt-4 divide-y divide-[#E5DFD2]">
              {cart.items.map((item) => (
                <div key={item.id} className="flex items-center justify-between py-3 text-sm">
                  <div>
                    <div className="font-semibold text-[#202B23]">{item.productName}</div>
                    <div className="text-xs text-[#68736B]">
                      {item.variantLabel} × {item.quantity}
                    </div>
                  </div>
                  <span className="font-semibold text-[#0B3825]">{formatInr(item.lineTotal)}</span>
                </div>
              ))}
            </div>

            <div className="mt-4 space-y-2 border-t border-[#E5DFD2] pt-4 text-sm">
              <div className="flex justify-between text-[#68736B]">
                <span>Subtotal</span>
                <span>{formatInr(cart.subtotal)}</span>
              </div>
              {cart.discountAmount > 0 && (
                <div className="flex justify-between text-[#71843C]">
                  <span>Discount ({cart.appliedCouponCode})</span>
                  <span>-{formatInr(cart.discountAmount)}</span>
                </div>
              )}
              <div className="flex justify-between text-[#68736B]">
                <span>Included GST</span>
                <span>{formatInr(cart.taxAmount)}</span>
              </div>
              <div className="flex justify-between text-[#68736B]">
                <span>Shipping</span>
                <span>{shippingCharge === 0 ? "Free" : formatInr(shippingCharge)}</span>
              </div>
              <div className="flex justify-between border-t border-[#E5DFD2] pt-3 text-lg font-bold text-[#0B3825]">
                <span>Total Payable</span>
                <span>{formatInr(finalTotal)}</span>
              </div>
            </div>

            <button
              type="submit"
              disabled={submitting || shippingInfo?.isServiceable === false}
              className="mt-6 flex w-full items-center justify-center gap-2 rounded-xl bg-[#0B3825] px-6 py-3.5 text-sm font-semibold text-[#F8F3E7] hover:bg-[#07281A] disabled:opacity-50"
            >
              <CheckCircle2 className="h-4 w-4" />
              {submitting
                ? "Processing Order..."
                : paymentMethod === "CashOnDelivery"
                ? "Confirm COD Order"
                : "Proceed to Razorpay Payment"}
            </button>

            <p className="mt-3 flex items-center justify-center gap-1.5 text-[11px] text-[#68736B]">
              <ShieldCheck className="h-3.5 w-3.5 text-[#71843C]" />
              Stock is reserved atomically at checkout. Never oversold.
            </p>
          </aside>
        </form>
      </div>
    </>
  );
}
