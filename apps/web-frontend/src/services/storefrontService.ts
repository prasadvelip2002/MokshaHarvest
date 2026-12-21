import { apiClient } from "@/lib/api";
import { getOrCreateGuestToken } from "@/lib/utils";
import type {
  Address,
  ApiResponse,
  AuthSession,
  Cart,
  Category,
  OrderDetail,
  OrderSummary,
  PagedResult,
  ProductDetail,
  ProductSummary,
  PublicStoreSettings,
  Wishlist,
} from "@/types";

export const storefrontApi = {
  async getCategories(): Promise<Category[]> {
    const res = await apiClient.get<ApiResponse<Category[]>>("/categories");
    return res.data.data;
  },

  async getProducts(params: Record<string, string | number | boolean | undefined>): Promise<PagedResult<ProductSummary>> {
    const res = await apiClient.get<ApiResponse<PagedResult<ProductSummary>>>("/products", { params });
    return res.data.data;
  },

  async searchSuggestions(q: string): Promise<ProductSummary[]> {
    if (!q.trim()) return [];
    const res = await apiClient.get<ApiResponse<ProductSummary[]>>("/products/search", { params: { q } });
    return res.data.data;
  },

  async getProductBySlug(slug: string): Promise<ProductDetail> {
    const res = await apiClient.get<ApiResponse<ProductDetail>>(`/products/${slug}`);
    return res.data.data;
  },

  async getPublicSettings(): Promise<PublicStoreSettings> {
    const res = await apiClient.get<ApiResponse<PublicStoreSettings>>("/settings/public");
    return res.data.data;
  },

  async getCart(): Promise<Cart> {
    const res = await apiClient.get<ApiResponse<Cart>>("/cart", {
      params: { guestToken: getOrCreateGuestToken() },
    });
    return res.data.data;
  },

  async addToCart(productVariantId: string, quantity = 1): Promise<Cart> {
    const res = await apiClient.post<ApiResponse<Cart>>("/cart/items", {
      productVariantId,
      quantity,
      guestToken: getOrCreateGuestToken(),
    });
    return res.data.data;
  },

  async updateCartItem(itemId: string, quantity: number): Promise<Cart> {
    const res = await apiClient.put<ApiResponse<Cart>>(`/cart/items/${itemId}`, {
      quantity,
      guestToken: getOrCreateGuestToken(),
    });
    return res.data.data;
  },

  async removeCartItem(itemId: string): Promise<Cart> {
    const res = await apiClient.delete<ApiResponse<Cart>>(`/cart/items/${itemId}`, {
      params: { guestToken: getOrCreateGuestToken() },
    });
    return res.data.data;
  },

  async applyCoupon(couponCode: string): Promise<Cart> {
    const res = await apiClient.post<ApiResponse<Cart>>("/cart/coupon", {
      couponCode,
      guestToken: getOrCreateGuestToken(),
    });
    return res.data.data;
  },

  async removeCoupon(): Promise<Cart> {
    const res = await apiClient.delete<ApiResponse<Cart>>("/cart/coupon", {
      params: { guestToken: getOrCreateGuestToken() },
    });
    return res.data.data;
  },

  async getWishlist(): Promise<Wishlist> {
    const res = await apiClient.get<ApiResponse<Wishlist>>("/wishlist", {
      params: { guestToken: getOrCreateGuestToken() },
    });
    return res.data.data;
  },

  async addWishlistItem(productId: string, preferredVariantId?: string): Promise<Wishlist> {
    const res = await apiClient.post<ApiResponse<Wishlist>>("/wishlist/items", {
      productId,
      preferredVariantId,
      guestToken: getOrCreateGuestToken(),
    });
    return res.data.data;
  },

  async removeWishlistItem(id: string): Promise<Wishlist> {
    const res = await apiClient.delete<ApiResponse<Wishlist>>(`/wishlist/items/${id}`, {
      params: { guestToken: getOrCreateGuestToken() },
    });
    return res.data.data;
  },

  async checkShipping(pinCode: string, state?: string, orderSubtotal = 0, totalWeightKg = 0.5) {
    const res = await apiClient.post("/checkout/shipping", {
      pinCode,
      state,
      orderSubtotal,
      totalWeightKg,
    });
    return res.data.data as {
      isServiceable: boolean;
      isCodAvailable: boolean;
      shippingCharge: number;
      freeShippingThreshold?: number;
      estimatedDaysMin: number;
      estimatedDaysMax: number;
      zoneName: string;
      message: string;
    };
  },

  async validateCheckout(payload: { pinCode: string; state: string; couponCode?: string; paymentMethod: string }) {
    const res = await apiClient.post("/checkout/validate", {
      ...payload,
      guestToken: getOrCreateGuestToken(),
    });
    return res.data.data;
  },

  async placeOrder(payload: unknown) {
    const res = await apiClient.post("/checkout/place-order", {
      ...(payload as object),
      guestToken: getOrCreateGuestToken(),
    });
    return res.data.data as {
      orderId: string;
      orderNumber: string;
      orderStatus: string;
      paymentStatus: string;
      paymentMethod: string;
      totalAmount: number;
      currency: string;
      razorpayOrderId?: string;
      razorpayKeyId?: string;
    };
  },

  async verifyPayment(payload: {
    orderId: string;
    razorpayOrderId: string;
    razorpayPaymentId: string;
    razorpaySignature: string;
  }): Promise<OrderDetail> {
    const res = await apiClient.post<ApiResponse<OrderDetail>>("/payments/verify", payload);
    return res.data.data;
  },

  async login(email: string, password: string): Promise<AuthSession> {
    const res = await apiClient.post<ApiResponse<AuthSession>>("/auth/login", {
      email,
      password,
      guestToken: getOrCreateGuestToken(),
    });
    return res.data.data;
  },

  async register(payload: {
    fullName: string;
    email: string;
    phoneNumber?: string;
    password: string;
    whatsAppOptIn?: boolean;
    emailMarketingOptIn?: boolean;
  }): Promise<AuthSession> {
    const res = await apiClient.post<ApiResponse<AuthSession>>("/auth/register", {
      ...payload,
      guestToken: getOrCreateGuestToken(),
    });
    return res.data.data;
  },

  async getMyOrders(): Promise<OrderSummary[]> {
    const res = await apiClient.get<ApiResponse<OrderSummary[]>>("/orders");
    return res.data.data;
  },

  async getOrderDetail(id: string, orderNumber?: string): Promise<OrderDetail> {
    const res = await apiClient.get<ApiResponse<OrderDetail>>(`/orders/${id}`, {
      params: orderNumber ? { orderNumber } : undefined,
    });
    return res.data.data;
  },

  async trackOrder(orderNumber: string, contact?: string): Promise<OrderDetail> {
    const res = await apiClient.get<ApiResponse<OrderDetail>>(`/orders/track/${encodeURIComponent(orderNumber)}`, {
      params: contact ? { contact } : undefined,
    });
    return res.data.data;
  },

  async cancelOrder(id: string, reason: string): Promise<OrderDetail> {
    const res = await apiClient.post<ApiResponse<OrderDetail>>(`/orders/${id}/cancel`, { reason });
    return res.data.data;
  },

  async getAddresses(): Promise<Address[]> {
    const res = await apiClient.get<ApiResponse<Address[]>>("/customer/addresses");
    return res.data.data;
  },

  async createAddress(payload: Omit<Address, "id">): Promise<Address> {
    const res = await apiClient.post<ApiResponse<Address>>("/customer/addresses", payload);
    return res.data.data;
  },

  async deleteAddress(id: string): Promise<void> {
    await apiClient.delete(`/customer/addresses/${id}`);
  },

  async submitBulkEnquiry(payload: unknown): Promise<string> {
    const res = await apiClient.post<ApiResponse<string>>("/bulk-enquiries", payload);
    return res.data.message;
  },

  async submitContact(payload: unknown): Promise<string> {
    const res = await apiClient.post<ApiResponse<string>>("/contact", payload);
    return res.data.message;
  },

  async subscribeNewsletter(payload: { email: string; name?: string; marketingConsentGiven: boolean }): Promise<string> {
    const res = await apiClient.post<ApiResponse<string>>("/newsletter", payload);
    return res.data.message;
  },

  async submitReview(payload: {
    productId: string;
    reviewerName: string;
    rating: number;
    title: string;
    comment: string;
  }): Promise<string> {
    const res = await apiClient.post<ApiResponse<string>>("/reviews", payload);
    return res.data.message;
  },
};
