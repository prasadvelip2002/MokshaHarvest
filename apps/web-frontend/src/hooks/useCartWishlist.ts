"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { storefrontApi } from "@/services/storefrontService";
import { useCartUiStore } from "@/stores/useCartUiStore";

export function useCart() {
  return useQuery({
    queryKey: ["cart"],
    queryFn: () => storefrontApi.getCart(),
    retry: 1,
  });
}

export function useWishlist() {
  return useQuery({
    queryKey: ["wishlist"],
    queryFn: () => storefrontApi.getWishlist(),
    retry: 1,
  });
}

export function usePublicSettings() {
  return useQuery({
    queryKey: ["public-settings"],
    queryFn: () => storefrontApi.getPublicSettings(),
    staleTime: 5 * 60 * 1000,
    retry: 1,
  });
}

export function useCategories() {
  return useQuery({
    queryKey: ["categories"],
    queryFn: () => storefrontApi.getCategories(),
    staleTime: 5 * 60 * 1000,
    retry: 1,
  });
}

export function useCartActions() {
  const qc = useQueryClient();
  const { openCart, pushToast } = useCartUiStore();

  const addToCart = useMutation({
    mutationFn: ({ variantId, quantity = 1 }: { variantId: string; quantity?: number; silentOpen?: boolean }) =>
      storefrontApi.addToCart(variantId, quantity),
    onSuccess: (data, vars) => {
      qc.setQueryData(["cart"], data);
      if (!vars.silentOpen) openCart();
      pushToast("Added to your basket", "Your selection is ready in your shopping cart.");
    },
    onError: (err: Error) => {
      pushToast("Could not add item", err.message, "error");
    },
  });

  const updateQty = useMutation({
    mutationFn: ({ itemId, quantity }: { itemId: string; quantity: number }) =>
      storefrontApi.updateCartItem(itemId, quantity),
    onSuccess: (data) => qc.setQueryData(["cart"], data),
    onError: (err: Error) => pushToast("Update failed", err.message, "error"),
  });

  const removeItem = useMutation({
    mutationFn: (itemId: string) => storefrontApi.removeCartItem(itemId),
    onSuccess: (data) => {
      qc.setQueryData(["cart"], data);
      pushToast("Removed from cart", undefined, "info");
    },
  });

  const applyCoupon = useMutation({
    mutationFn: (code: string) => storefrontApi.applyCoupon(code),
    onSuccess: (data) => {
      qc.setQueryData(["cart"], data);
      pushToast("Coupon applied", `Code ${data.appliedCouponCode} saved you money!`);
    },
    onError: (err: Error) => pushToast("Invalid coupon", err.message, "error"),
  });

  const removeCoupon = useMutation({
    mutationFn: () => storefrontApi.removeCoupon(),
    onSuccess: (data) => qc.setQueryData(["cart"], data),
  });

  const toggleWishlist = useMutation({
    mutationFn: async ({ productId, variantId, isWishlisted }: { productId: string; variantId?: string; isWishlisted: boolean }) => {
      if (isWishlisted) return storefrontApi.removeWishlistItem(productId);
      return storefrontApi.addWishlistItem(productId, variantId);
    },
    onSuccess: (data, vars) => {
      qc.setQueryData(["wishlist"], data);
      pushToast(vars.isWishlisted ? "Removed from wishlist" : "Saved to wishlist", undefined, "info");
    },
    onError: (err: Error) => pushToast("Wishlist error", err.message, "error"),
  });

  return { addToCart, updateQty, removeItem, applyCoupon, removeCoupon, toggleWishlist };
}
