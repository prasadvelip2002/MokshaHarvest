import { apiClient, API_BASE_URL, getAccessToken } from "@/lib/api";
import type { ApiResponse } from "@/types";

export const adminApi = {
  async getDashboard() {
    const res = await apiClient.get("/admin/dashboard");
    return res.data.data;
  },
  async getProducts() {
    const res = await apiClient.get("/admin/products");
    return res.data.data;
  },
  async toggleProductStatus(id: string, isActive: boolean, isFeatured?: boolean) {
    const res = await apiClient.patch(`/admin/products/${id}/status`, null, {
      params: { isActive, isFeatured },
    });
    return res.data;
  },
  async createProduct(payload: unknown) {
    const res = await apiClient.post("/admin/products", payload);
    return res.data;
  },
  async updateProduct(id: string, payload: unknown) {
    const res = await apiClient.put(`/admin/products/${id}`, payload);
    return res.data;
  },
  async uploadImage(file: File, folder = "products"): Promise<string> {
    const formData = new FormData();
    formData.append("file", file);
    const res = await apiClient.post<ApiResponse<string>>("/admin/uploads/image", formData, {
      params: { folder },
      headers: { "Content-Type": "multipart/form-data" },
    });
    return res.data.data;
  },
  async getCategories() {
    const res = await apiClient.get("/admin/categories");
    return res.data.data;
  },
  async getInventory() {
    const res = await apiClient.get("/admin/inventory");
    return res.data.data;
  },
  async adjustInventory(payload: {
    productVariantId: string;
    transactionType: string;
    quantityDelta: number;
    batchNumber?: string;
    manufacturingDate?: string;
    expiryDate?: string;
    notes?: string;
  }) {
    const res = await apiClient.post("/admin/inventory/adjust", payload);
    return res.data;
  },
  async getOrders(status?: string, search?: string) {
    const res = await apiClient.get("/admin/orders", { params: { status, search } });
    return res.data.data;
  },
  async updateOrderStatus(
    id: string,
    payload: { newStatus: string; notes?: string; courierName?: string; trackingNumber?: string; trackingUrl?: string }
  ) {
    const res = await apiClient.put(`/admin/orders/${id}/status`, payload);
    return res.data;
  },
  async processRefund(id: string, amount: number, reason: string) {
    const res = await apiClient.post(`/admin/orders/${id}/refund`, { amount, reason });
    return res.data;
  },
  async getCustomers() {
    const res = await apiClient.get("/admin/customers");
    return res.data.data;
  },
  async getEnquiries() {
    const res = await apiClient.get("/admin/enquiries");
    return res.data.data;
  },
  async getCoupons() {
    const res = await apiClient.get("/admin/coupons");
    return res.data.data;
  },
  async createCoupon(payload: unknown) {
    const res = await apiClient.post("/admin/coupons", payload);
    return res.data;
  },
  async getSettings() {
    const res = await apiClient.get<ApiResponse<Array<{ id: string; key: string; group: string; value: string; description?: string; isPublic: boolean }>>>("/admin/settings");
    return res.data.data;
  },
  async updateSettings(updates: Array<{ key: string; value: string; group: string; isPublic: boolean }>) {
    const res = await apiClient.put("/admin/settings", updates);
    return res.data;
  },
  async downloadSalesCsv() {
    const token = getAccessToken();
    const res = await fetch(`${API_BASE_URL}/api/v1/admin/reports/sales-csv`, {
      headers: token ? { Authorization: `Bearer ${token}` } : {},
      credentials: "include",
    });
    if (!res.ok) throw new Error("Failed to export sales CSV.");
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `moksha-harvest-sales-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  },
};
