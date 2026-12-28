"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  BarChart3,
  Boxes,
  Download,
  IndianRupee,
  LogOut,
  MessageSquare,
  Package,
  Pencil,
  Plus,
  Settings,
  ShoppingBag,
  Tag,
  Users,
} from "lucide-react";
import { useAuthStore } from "@/stores/useAuthStore";
import { adminApi } from "@/services/adminService";
import { useCartUiStore } from "@/stores/useCartUiStore";
import { buildWhatsAppLink, formatInr } from "@/lib/utils";
import { ProductFormModal, type AdminProductRecord } from "@/components/admin/ProductFormModal";

function formatLabel(raw: string): string {
  return raw.replace(/([a-z])([A-Z])/g, "$1 $2");
}

type AdminTab = "overview" | "products" | "inventory" | "orders" | "customers" | "coupons" | "settings";

export default function AdminDashboardPage() {
  const router = useRouter();
  const qc = useQueryClient();
  const { session, isHydrated, logout } = useAuthStore();
  const { pushToast } = useCartUiStore();
  const [tab, setTab] = useState<AdminTab>("overview");

  const isAdmin =
    session?.roles?.some((r) => ["Admin", "SuperAdmin", "OrderManager"].includes(r)) ?? false;

  const { data: dashboard } = useQuery({
    queryKey: ["admin-dashboard"],
    queryFn: () => adminApi.getDashboard(),
    enabled: isAdmin,
  });

  const { data: products } = useQuery({
    queryKey: ["admin-products"],
    queryFn: () => adminApi.getProducts(),
    enabled: isAdmin && (tab === "products" || tab === "overview"),
  });

  const { data: categories } = useQuery({
    queryKey: ["admin-categories"],
    queryFn: () => adminApi.getCategories(),
    enabled: isAdmin && tab === "products",
  });

  const { data: inventory } = useQuery({
    queryKey: ["admin-inventory"],
    queryFn: () => adminApi.getInventory(),
    enabled: isAdmin && tab === "inventory",
  });

  const { data: orders } = useQuery({
    queryKey: ["admin-orders"],
    queryFn: () => adminApi.getOrders(),
    enabled: isAdmin && tab === "orders",
  });

  const { data: customers } = useQuery({
    queryKey: ["admin-customers"],
    queryFn: () => adminApi.getCustomers(),
    enabled: isAdmin && tab === "customers",
  });

  const { data: enquiries } = useQuery({
    queryKey: ["admin-enquiries"],
    queryFn: () => adminApi.getEnquiries(),
    enabled: isAdmin && tab === "customers",
  });

  const { data: coupons } = useQuery({
    queryKey: ["admin-coupons"],
    queryFn: () => adminApi.getCoupons(),
    enabled: isAdmin && tab === "coupons",
  });

  const { data: settingsList } = useQuery({
    queryKey: ["admin-settings"],
    queryFn: () => adminApi.getSettings(),
    enabled: isAdmin && tab === "settings",
  });

  // Inventory adjustment state
  const [adjVariantId, setAdjVariantId] = useState("");
  const [adjType, setAdjType] = useState("StockReceived");
  const [adjDelta, setAdjDelta] = useState(10);
  const [adjBatch, setAdjBatch] = useState("");
  const [adjNotes, setAdjNotes] = useState("");

  // Order status update state
  const [editingOrderId, setEditingOrderId] = useState<string | null>(null);
  const [orderNextStatus, setOrderNextStatus] = useState("Processing");
  const [courierName, setCourierName] = useState("");
  const [trackingNumber, setTrackingNumber] = useState("");

  // Coupon create state
  const [couponCode, setCouponCode] = useState("");
  const [couponDesc, setCouponDesc] = useState("");
  const [couponType, setCouponType] = useState("Percentage");
  const [couponValue, setCouponValue] = useState(10);
  const [couponMin, setCouponMin] = useState(499);

  // Product modal state
  const [productModalOpen, setProductModalOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState<AdminProductRecord | null>(null);
  const [togglingProductId, setTogglingProductId] = useState<string | null>(null);
  const [exportingCsv, setExportingCsv] = useState(false);

  // Settings edits
  const [settingEdits, setSettingEdits] = useState<Record<string, string>>({});

  if (!isHydrated) {
    return <div className="mx-auto max-w-7xl p-10 text-sm text-[#68736B]">Loading Admin Portal...</div>;
  }

  if (!session || !isAdmin) {
    return (
      <div className="mx-auto max-w-lg px-4 py-16 text-center">
        <h1 className="font-editorial text-3xl font-bold text-[#0B3825]">Admin Portal</h1>
        <p className="mt-2 text-sm text-[#68736B]">
          Administrator authentication is required to manage Moksha Harvest products, inventory,
          orders, and store compliance settings.
        </p>
        <Link href="/login" className="mt-6 inline-block rounded-xl bg-[#0B3825] px-6 py-3 text-sm font-semibold text-[#F8F3E7]">
          Sign In as Administrator
        </Link>
      </div>
    );
  }

  const handleInventoryAdjust = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!adjVariantId) return;
    try {
      await adminApi.adjustInventory({
        productVariantId: adjVariantId,
        transactionType: adjType,
        quantityDelta: Number(adjDelta),
        batchNumber: adjBatch || undefined,
        notes: adjNotes || undefined,
      });
      pushToast("Inventory updated", "Stock adjustment recorded.");
      qc.invalidateQueries({ queryKey: ["admin-inventory"] });
      qc.invalidateQueries({ queryKey: ["admin-dashboard"] });
      setAdjNotes("");
    } catch (err) {
      pushToast("Inventory error", (err as Error).message, "error");
    }
  };

  const handleOrderStatusSave = async (orderId: string) => {
    try {
      await adminApi.updateOrderStatus(orderId, {
        newStatus: orderNextStatus,
        courierName: courierName || undefined,
        trackingNumber: trackingNumber || undefined,
      });
      pushToast("Order updated", `Status changed to ${orderNextStatus}.`);
      setEditingOrderId(null);
      qc.invalidateQueries({ queryKey: ["admin-orders"] });
      qc.invalidateQueries({ queryKey: ["admin-dashboard"] });
    } catch (err) {
      pushToast("Order update failed", (err as Error).message, "error");
    }
  };

  const handleCreateCoupon = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await adminApi.createCoupon({
        code: couponCode,
        description: couponDesc,
        discountType: couponType,
        discountValue: Number(couponValue),
        minimumOrderAmount: Number(couponMin),
        startsAtUtc: new Date().toISOString(),
        endsAtUtc: new Date(Date.now() + 90 * 86400 * 1000).toISOString(),
        isActive: true,
      });
      pushToast("Coupon created", `${couponCode.toUpperCase()} is now active.`);
      setCouponCode("");
      setCouponDesc("");
      qc.invalidateQueries({ queryKey: ["admin-coupons"] });
    } catch (err) {
      pushToast("Coupon error", (err as Error).message, "error");
    }
  };

  const handleSaveSettings = async () => {
    if (!settingsList) return;
    const updates = settingsList.map((s) => ({
      key: s.key,
      value: settingEdits[s.key] ?? s.value,
      group: s.group,
      isPublic: s.isPublic,
    }));
    try {
      await adminApi.updateSettings(updates);
      pushToast("Settings saved", "Storefront & compliance settings updated.");
      qc.invalidateQueries({ queryKey: ["admin-settings"] });
      qc.invalidateQueries({ queryKey: ["public-settings"] });
    } catch (err) {
      pushToast("Save failed", (err as Error).message, "error");
    }
  };

  const handleLogout = async () => {
    await logout();
    qc.invalidateQueries({ queryKey: ["cart"] });
    qc.invalidateQueries({ queryKey: ["wishlist"] });
    pushToast("Signed out", "You have been logged out of Admin.");
    router.push("/login");
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 pb-24 sm:px-6 lg:px-8 lg:pb-8">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#E5DFD2] pb-5">
        <div>
          <span className="text-xs font-semibold uppercase tracking-[0.18em] text-[#71843C]">
            Moksha Harvest Management Console
          </span>
          <h1 className="font-editorial text-3xl font-bold text-[#0B3825]">Admin Dashboard</h1>
          <p className="mt-0.5 text-xs text-[#68736B]">{session.email}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={exportingCsv}
            onClick={async () => {
              setExportingCsv(true);
              try {
                await adminApi.downloadSalesCsv();
                pushToast("Export ready", "Sales CSV download started.");
              } catch (err) {
                pushToast("Export failed", (err as Error).message, "error");
              } finally {
                setExportingCsv(false);
              }
            }}
            className="inline-flex items-center gap-2 rounded-xl border border-[#0B3825] bg-[#FCF9F2] px-4 py-2 text-xs font-semibold text-[#0B3825] hover:bg-[#0B3825]/5 disabled:opacity-60"
          >
            <Download className="h-4 w-4" /> {exportingCsv ? "Exporting..." : "Export Sales CSV"}
          </button>
          <button
            type="button"
            onClick={handleLogout}
            className="inline-flex items-center gap-2 rounded-xl border border-[#801D35]/40 bg-white px-4 py-2 text-xs font-semibold text-[#801D35] hover:bg-[#FDF2F4]"
          >
            <LogOut className="h-4 w-4" /> Logout
          </button>
        </div>
      </div>

      {/* Navigation Tabs */}
      <div className="mt-6 flex flex-wrap gap-2">
        {[
          { key: "overview", label: "Overview", icon: BarChart3 },
          { key: "products", label: "Products", icon: ShoppingBag },
          { key: "inventory", label: "Inventory & Batches", icon: Boxes },
          { key: "orders", label: "Orders", icon: Package },
          { key: "customers", label: "Customers & Enquiries", icon: Users },
          { key: "coupons", label: "Coupons", icon: Tag },
          { key: "settings", label: "Settings & Compliance", icon: Settings },
        ].map((item) => {
          const Icon = item.icon;
          return (
            <button
              key={item.key}
              type="button"
              onClick={() => setTab(item.key as AdminTab)}
              className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-semibold transition sm:text-sm ${
                tab === item.key
                  ? "bg-[#0B3825] text-[#F8F3E7]"
                  : "border border-[#E5DFD2] bg-[#FCF9F2] text-[#202B23]"
              }`}
            >
              <Icon className="h-4 w-4" /> {item.label}
            </button>
          );
        })}
      </div>

      {/* OVERVIEW */}
      {tab === "overview" && dashboard && (
        <div className="mt-6 space-y-6">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {[
              { label: "Total Revenue", value: formatInr(dashboard.totalRevenue), icon: IndianRupee },
              { label: "Total Orders", value: String(dashboard.totalOrders), icon: Package },
              { label: "Pending Orders", value: String(dashboard.pendingOrders), icon: ShoppingBag },
              { label: "Low / Out of Stock", value: `${dashboard.lowStockProductsCount} / ${dashboard.outOfStockProductsCount}`, icon: Boxes },
            ].map((kpi) => {
              const Icon = kpi.icon;
              return (
                <div key={kpi.label} className="rounded-2xl border border-[#E5DFD2] bg-[#FCF9F2] p-5">
                  <div className="flex items-center justify-between text-xs font-semibold uppercase tracking-wider text-[#68736B]">
                    <span>{kpi.label}</span>
                    <Icon className="h-4 w-4 text-[#0B3825]" />
                  </div>
                  <div className="font-editorial mt-2 text-2xl font-bold text-[#0B3825]">{kpi.value}</div>
                </div>
              );
            })}
          </div>

          <div className="grid gap-6 lg:grid-cols-2">
            <div className="rounded-2xl border border-[#E5DFD2] bg-[#FCF9F2] p-6">
              <h2 className="font-editorial text-lg font-bold text-[#0B3825]">7-Day Sales Trend</h2>
              <div className="mt-4 space-y-2.5 text-xs">
                {dashboard.salesTrend.map((d: { dateLabel: string; revenue: number; ordersCount: number }) => (
                  <div key={d.dateLabel} className="flex items-center gap-3">
                    <span className="w-14 font-medium text-[#68736B]">{d.dateLabel}</span>
                    <div className="h-3 flex-1 overflow-hidden rounded-full bg-[#E5DFD2]">
                      <div
                        className="h-full rounded-full bg-[#0B3825]"
                        style={{ width: `${Math.min(100, d.revenue > 0 ? Math.max(8, (d.revenue / Math.max(1, dashboard.totalRevenue)) * 100) : 0)}%` }}
                      />
                    </div>
                    <span className="w-24 text-right font-semibold text-[#202B23]">
                      {formatInr(d.revenue)} ({d.ordersCount})
                    </span>
                  </div>
                ))}
              </div>
            </div>

            <div className="rounded-2xl border border-[#E5DFD2] bg-[#FCF9F2] p-6">
              <h2 className="font-editorial text-lg font-bold text-[#0B3825]">Recent Orders</h2>
              <div className="mt-3 divide-y divide-[#E5DFD2] text-sm">
                {dashboard.recentOrders.length === 0 ? (
                  <p className="py-4 text-xs text-[#68736B]">No orders recorded yet.</p>
                ) : (
                  dashboard.recentOrders.map((o: { id: string; orderNumber: string; orderStatus: string; totalAmount: number }) => (
                    <div key={o.id} className="flex items-center justify-between py-2.5">
                      <div>
                        <div className="font-semibold text-[#0B3825]">{o.orderNumber}</div>
                        <div className="text-xs text-[#68736B]">{o.orderStatus}</div>
                      </div>
                      <span className="font-bold">{formatInr(o.totalAmount)}</span>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* PRODUCTS */}
      {tab === "products" && (
        <div className="mt-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-editorial text-xl font-bold text-[#0B3825]">
                Catalogue Products ({products?.length ?? 0})
              </h2>
              <p className="text-xs text-[#68736B]">
                Add new products, upload packaging images, edit variants &amp; pricing, or publish/unpublish items.
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                setEditingProduct(null);
                setProductModalOpen(true);
              }}
              className="inline-flex items-center gap-2 rounded-xl bg-[#0B3825] px-4 py-2.5 text-xs font-semibold text-[#F8F3E7] hover:bg-[#07281A] sm:text-sm"
            >
              <Plus className="h-4 w-4" /> Add Product
            </button>
          </div>

          <div className="overflow-x-auto rounded-2xl border border-[#E5DFD2] bg-[#FCF9F2]">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-[#E5DFD2] bg-[#F8F3E7] text-xs uppercase text-[#68736B]">
                <tr>
                  <th className="p-4">Product</th>
                  <th className="p-4">Category</th>
                  <th className="p-4">Variants &amp; Stock</th>
                  <th className="p-4">Compliance</th>
                  <th className="p-4">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E5DFD2]">
                {(products ?? []).map((p: AdminProductRecord & { categoryName: string }) => (
                  <tr key={p.id}>
                    <td className="p-4 font-semibold text-[#0B3825]">{p.name}</td>
                    <td className="p-4 text-xs text-[#68736B]">{p.categoryName}</td>
                    <td className="p-4 text-xs">
                      {p.variants.map((v) => (
                        <div key={v.id ?? v.sku}>
                          {v.variantLabel}: {formatInr(v.sellingPrice)} ({v.availableStock ?? 0} left)
                        </div>
                      ))}
                    </td>
                    <td className="p-4 text-xs">{formatLabel(p.complianceReviewStatus)}</td>
                    <td className="p-4 text-xs">
                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            setEditingProduct(p);
                            setProductModalOpen(true);
                          }}
                          className="inline-flex items-center gap-1 rounded-lg border border-[#0B3825] bg-white px-2.5 py-1 font-semibold text-[#0B3825] hover:bg-[#0B3825]/5"
                        >
                          <Pencil className="h-3 w-3" /> Edit
                        </button>
                        <button
                          type="button"
                          disabled={togglingProductId === p.id}
                          onClick={async () => {
                            setTogglingProductId(p.id);
                            try {
                              await adminApi.toggleProductStatus(p.id, !p.isActive, p.isFeatured);
                              pushToast(
                                p.isActive ? "Product unpublished" : "Product published",
                                p.name
                              );
                              qc.invalidateQueries({ queryKey: ["admin-products"] });
                              qc.invalidateQueries({ queryKey: ["admin-dashboard"] });
                              qc.invalidateQueries({ queryKey: ["products"] });
                            } catch (err) {
                              pushToast("Update failed", (err as Error).message, "error");
                            } finally {
                              setTogglingProductId(null);
                            }
                          }}
                          className={`rounded-lg px-3 py-1 font-semibold disabled:opacity-60 ${
                            p.isActive ? "bg-[#0B3825] text-[#F8F3E7]" : "bg-[#E5DFD2] text-[#202B23]"
                          }`}
                        >
                          {p.isActive ? "Published" : "Unpublished"}
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <ProductFormModal
            open={productModalOpen}
            categories={categories ?? []}
            editingProduct={editingProduct}
            onClose={() => setProductModalOpen(false)}
            onSaved={() => {
              qc.invalidateQueries({ queryKey: ["admin-products"] });
              qc.invalidateQueries({ queryKey: ["admin-dashboard"] });
              qc.invalidateQueries({ queryKey: ["admin-inventory"] });
              qc.invalidateQueries({ queryKey: ["products"] });
            }}
          />
        </div>
      )}

      {/* INVENTORY */}
      {tab === "inventory" && (
        <div className="mt-6 grid gap-6 lg:grid-cols-12">
          <form onSubmit={handleInventoryAdjust} className="space-y-3 rounded-2xl border border-[#E5DFD2] bg-[#FCF9F2] p-5 lg:col-span-4 lg:self-start">
            <h2 className="font-editorial text-lg font-bold text-[#0B3825]">Adjust Stock / Add Batch</h2>
            <select required value={adjVariantId} onChange={(e) => setAdjVariantId(e.target.value)} className="w-full rounded-lg border border-[#E5DFD2] bg-white px-3 py-2 text-xs">
              <option value="">Select Product Variant...</option>
              {(inventory ?? []).map((inv: { productVariantId: string; productName: string; variantLabel: string; sku: string }) => (
                <option key={inv.productVariantId} value={inv.productVariantId}>
                  {inv.productName} ({inv.variantLabel}) [{inv.sku}]
                </option>
              ))}
            </select>
            <select value={adjType} onChange={(e) => setAdjType(e.target.value)} className="w-full rounded-lg border border-[#E5DFD2] bg-white px-3 py-2 text-xs">
              <option value="StockReceived">Stock Received</option>
              <option value="Adjustment">Manual Adjustment</option>
              <option value="Damaged">Damaged Stock</option>
              <option value="Expired">Expired Stock</option>
            </select>
            <input type="number" required value={adjDelta} onChange={(e) => setAdjDelta(Number(e.target.value))} placeholder="Quantity Delta" className="w-full rounded-lg border border-[#E5DFD2] bg-white px-3 py-2 text-xs" />
            <input type="text" value={adjBatch} onChange={(e) => setAdjBatch(e.target.value)} placeholder="Batch Number (optional)" className="w-full rounded-lg border border-[#E5DFD2] bg-white px-3 py-2 text-xs" />
            <input type="text" value={adjNotes} onChange={(e) => setAdjNotes(e.target.value)} placeholder="Notes" className="w-full rounded-lg border border-[#E5DFD2] bg-white px-3 py-2 text-xs" />
            <button type="submit" className="w-full rounded-xl bg-[#0B3825] px-4 py-2.5 text-xs font-semibold text-[#F8F3E7]">
              Apply Adjustment
            </button>
          </form>

          <div className="overflow-x-auto rounded-2xl border border-[#E5DFD2] bg-[#FCF9F2] lg:col-span-8">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-[#E5DFD2] bg-[#F8F3E7] uppercase text-[#68736B]">
                <tr>
                  <th className="p-3">SKU</th>
                  <th className="p-3">Product</th>
                  <th className="p-3">Available</th>
                  <th className="p-3">Reserved</th>
                  <th className="p-3">Damaged</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E5DFD2]">
                {(inventory ?? []).map((inv: { id: string; sku: string; productName: string; variantLabel: string; availableStock: number; reservedStock: number; damagedStock: number; lowStockThreshold: number }) => (
                  <tr key={inv.id}>
                    <td className="p-3 font-mono">{inv.sku}</td>
                    <td className="p-3 font-semibold">{inv.productName} ({inv.variantLabel})</td>
                    <td className={`p-3 font-bold ${inv.availableStock <= inv.lowStockThreshold ? "text-[#801D35]" : "text-[#0B3825]"}`}>{inv.availableStock}</td>
                    <td className="p-3">{inv.reservedStock}</td>
                    <td className="p-3">{inv.damagedStock}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* ORDERS */}
      {tab === "orders" && (
        <div className="mt-6 space-y-4">
          {(orders ?? []).map((o: { id: string; orderNumber: string; orderStatus: string; paymentStatus: string; paymentMethod: string; totalAmount: number; createdAtUtc: string }) => (
            <div key={o.id} className="rounded-2xl border border-[#E5DFD2] bg-[#FCF9F2] p-5">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div>
                  <div className="font-editorial text-lg font-bold text-[#0B3825]">{o.orderNumber}</div>
                  <div className="text-xs text-[#68736B]">
                    {new Date(o.createdAtUtc).toLocaleString("en-IN")} • {o.paymentMethod} ({o.paymentStatus}) • Status: <strong>{o.orderStatus}</strong>
                  </div>
                </div>
                <div className="flex items-center gap-3">
                  <span className="font-bold text-[#0B3825]">{formatInr(o.totalAmount)}</span>
                  <button
                    type="button"
                    onClick={() => {
                      setEditingOrderId(editingOrderId === o.id ? null : o.id);
                      setOrderNextStatus(o.orderStatus);
                      setCourierName("");
                      setTrackingNumber("");
                    }}
                    className="rounded-lg bg-[#0B3825] px-3 py-1.5 text-xs font-semibold text-[#F8F3E7]"
                  >
                    Manage
                  </button>
                </div>
              </div>

              {editingOrderId === o.id && (
                <div className="mt-4 grid gap-3 border-t border-[#E5DFD2] pt-4 sm:grid-cols-4">
                  <select value={orderNextStatus} onChange={(e) => setOrderNextStatus(e.target.value)} className="rounded-lg border border-[#E5DFD2] bg-white px-3 py-2 text-xs">
                    {["PendingPayment", "Confirmed", "Processing", "Packed", "Shipped", "OutForDelivery", "Delivered", "Cancelled", "Returned"].map((st) => (
                      <option key={st} value={st}>{st}</option>
                    ))}
                  </select>
                  <input placeholder="Courier Name" value={courierName} onChange={(e) => setCourierName(e.target.value)} className="rounded-lg border border-[#E5DFD2] bg-white px-3 py-2 text-xs" />
                  <input placeholder="Tracking Number" value={trackingNumber} onChange={(e) => setTrackingNumber(e.target.value)} className="rounded-lg border border-[#E5DFD2] bg-white px-3 py-2 text-xs" />
                  <button type="button" onClick={() => handleOrderStatusSave(o.id)} className="rounded-lg bg-[#C89B3C] px-4 py-2 text-xs font-bold text-[#0B3825]">
                    Save &amp; Notify
                  </button>
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {/* CUSTOMERS & ENQUIRIES */}
      {tab === "customers" && (
        <div className="mt-6 grid gap-6 lg:grid-cols-2">
          <div className="rounded-2xl border border-[#E5DFD2] bg-[#FCF9F2] p-5">
            <h2 className="font-editorial text-xl font-bold text-[#0B3825]">Bulk Order Enquiries</h2>
            <div className="mt-3 space-y-3 text-xs">
              {(enquiries?.bulk ?? []).map((b: { id: string; fullName: string; businessName?: string; mobileNumber: string; cityState: string; productsRequired: string; estimatedQuantity: string }) => (
                <div key={b.id} className="rounded-xl border border-[#E5DFD2] bg-white p-3">
                  <div className="font-bold text-[#0B3825]">{b.fullName} {b.businessName ? `(${b.businessName})` : ""}</div>
                  <div className="text-[#68736B]">{b.cityState} • {b.mobileNumber}</div>
                  <div className="mt-1">{b.productsRequired} — Qty: {b.estimatedQuantity}</div>
                  <a
                    href={buildWhatsAppLink(`Hello ${b.fullName}, regarding your Moksha Harvest bulk order enquiry for ${b.productsRequired}:`)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="mt-2 inline-flex items-center gap-1 font-semibold text-[#0B3825] underline"
                  >
                    <MessageSquare className="h-3.5 w-3.5" /> Reply on WhatsApp
                  </a>
                </div>
              ))}
              {(!enquiries?.bulk || enquiries.bulk.length === 0) && <p className="text-[#68736B]">No bulk enquiries yet.</p>}
            </div>
          </div>

          <div className="rounded-2xl border border-[#E5DFD2] bg-[#FCF9F2] p-5">
            <h2 className="font-editorial text-xl font-bold text-[#0B3825]">Registered Customers ({customers?.length ?? 0})</h2>
            <div className="mt-3 divide-y divide-[#E5DFD2] text-xs">
              {(customers ?? []).map((c: { id: string; fullName: string; email: string; orderCount: number; totalSpent: number }) => (
                <div key={c.id} className="flex justify-between py-2.5">
                  <div>
                    <div className="font-semibold text-[#202B23]">{c.fullName}</div>
                    <div className="text-[#68736B]">{c.email}</div>
                  </div>
                  <div className="text-right">
                    <div>{c.orderCount} orders</div>
                    <div className="font-bold text-[#0B3825]">{formatInr(c.totalSpent)}</div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* COUPONS */}
      {tab === "coupons" && (
        <div className="mt-6 grid gap-6 lg:grid-cols-12">
          <form onSubmit={handleCreateCoupon} className="space-y-3 rounded-2xl border border-[#E5DFD2] bg-[#FCF9F2] p-5 lg:col-span-4">
            <h2 className="font-editorial text-lg font-bold text-[#0B3825]">Create Coupon</h2>
            <input required placeholder="Code (e.g. HARVEST15)" value={couponCode} onChange={(e) => setCouponCode(e.target.value.toUpperCase())} className="w-full rounded-lg border border-[#E5DFD2] bg-white px-3 py-2 text-xs uppercase" />
            <input required placeholder="Description" value={couponDesc} onChange={(e) => setCouponDesc(e.target.value)} className="w-full rounded-lg border border-[#E5DFD2] bg-white px-3 py-2 text-xs" />
            <select value={couponType} onChange={(e) => setCouponType(e.target.value)} className="w-full rounded-lg border border-[#E5DFD2] bg-white px-3 py-2 text-xs">
              <option value="Percentage">Percentage (%)</option>
              <option value="FixedAmount">Fixed Amount (₹)</option>
            </select>
            <input type="number" required value={couponValue} onChange={(e) => setCouponValue(Number(e.target.value))} placeholder="Discount Value" className="w-full rounded-lg border border-[#E5DFD2] bg-white px-3 py-2 text-xs" />
            <input type="number" required value={couponMin} onChange={(e) => setCouponMin(Number(e.target.value))} placeholder="Minimum Order ₹" className="w-full rounded-lg border border-[#E5DFD2] bg-white px-3 py-2 text-xs" />
            <button type="submit" className="w-full rounded-xl bg-[#0B3825] px-4 py-2.5 text-xs font-semibold text-[#F8F3E7]">
              Create Coupon
            </button>
          </form>
          <div className="space-y-3 lg:col-span-8">
            {(coupons ?? []).map((cp: { id: string; code: string; description: string; discountType: string; discountValue: number; minimumOrderAmount: number; timesUsed: number }) => (
              <div key={cp.id} className="flex items-center justify-between rounded-2xl border border-[#E5DFD2] bg-[#FCF9F2] p-4 text-sm">
                <div>
                  <span className="rounded-md bg-[#0B3825] px-2.5 py-0.5 font-mono text-xs font-bold text-[#F8F3E7]">{cp.code}</span>
                  <p className="mt-1 text-xs text-[#68736B]">{cp.description}</p>
                </div>
                <div className="text-right text-xs">
                  <div className="font-bold text-[#0B3825]">Min {formatInr(cp.minimumOrderAmount)}</div>
                  <div className="text-[#68736B]">Used {cp.timesUsed} times</div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* SETTINGS & COMPLIANCE */}
      {tab === "settings" && (
        <div className="mt-6 rounded-2xl border border-[#E5DFD2] bg-[#FCF9F2] p-6">
          <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#E5DFD2] pb-4">
            <div>
              <h2 className="font-editorial text-2xl font-bold text-[#0B3825]">
                Storefront, FSSAI, GSTIN &amp; Business Settings
              </h2>
              <p className="text-xs text-[#68736B]">
                Configure official address, email, FSSAI licence, GSTIN, announcements, and COD availability.
              </p>
            </div>
            <button type="button" onClick={handleSaveSettings} className="rounded-xl bg-[#0B3825] px-6 py-2.5 text-sm font-semibold text-[#F8F3E7]">
              Save All Settings
            </button>
          </div>
          <div className="mt-5 grid gap-4 md:grid-cols-2">
            {(settingsList ?? []).map((s) => (
              <div key={s.id} className="rounded-xl border border-[#E5DFD2] bg-white p-3.5">
                <label className="block text-xs font-bold text-[#0B3825]">{s.key}</label>
                {s.description && <p className="text-[11px] text-[#68736B]">{s.description}</p>}
                <input
                  type="text"
                  value={settingEdits[s.key] ?? s.value}
                  onChange={(e) => setSettingEdits((prev) => ({ ...prev, [s.key]: e.target.value }))}
                  className="mt-2 w-full rounded-lg border border-[#E5DFD2] px-3 py-2 text-sm"
                />
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
