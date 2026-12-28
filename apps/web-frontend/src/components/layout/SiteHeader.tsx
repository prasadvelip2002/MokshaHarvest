"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { usePathname, useRouter } from "next/navigation";
import {
  ChevronDown,
  Heart,
  Home,
  LogOut,
  Menu,
  Search,
  ShoppingBag,
  Store,
  User,
  X,
} from "lucide-react";
import { useCart, useCategories, usePublicSettings, useWishlist } from "@/hooks/useCartWishlist";
import { useCartUiStore } from "@/stores/useCartUiStore";
import { useAuthStore } from "@/stores/useAuthStore";
import { storefrontApi } from "@/services/storefrontService";
import type { ProductSummary } from "@/types";
import { formatInr } from "@/lib/utils";

const NAV_CATEGORIES = [
  { name: "Pickles", href: "/shop/pickles", slug: "pickles" },
  { name: "Chutney Powders", href: "/shop/chutney-powders", slug: "chutney-powders" },
  { name: "Healthy Powders", href: "/shop/healthy-powders", slug: "healthy-powders" },
  { name: "Freeze-Dried Fruits", href: "/shop/freeze-dried-fruits", slug: "freeze-dried-fruits" },
  { name: "Millets & Malt", href: "/shop/millets-and-malt", slug: "millets-and-malt" },
];

export function SiteHeader() {
  const router = useRouter();
  const pathname = usePathname();
  const { data: settings } = usePublicSettings();
  const { data: categories } = useCategories();
  const { data: cart } = useCart();
  const { data: wishlist } = useWishlist();
  const { openCart } = useCartUiStore();
  const { session, logout } = useAuthStore();

  const [mobileOpen, setMobileOpen] = useState(false);
  const [megaOpen, setMegaOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchTerm, setSearchTerm] = useState("");
  const [suggestions, setSuggestions] = useState<ProductSummary[]>([]);
  const [announcementIdx, setAnnouncementIdx] = useState(0);

  const announcements = settings?.announcements?.length
    ? settings.announcements
    : [
        "Homemade goodness, delivered to your doorstep.",
        "Bulk orders available.",
        "Discover authentic Karnataka flavours.",
      ];

  useEffect(() => {
    const timer = setInterval(() => {
      setAnnouncementIdx((prev) => (prev + 1) % announcements.length);
    }, 4500);
    return () => clearInterval(timer);
  }, [announcements.length]);

  useEffect(() => {
    const handle = setTimeout(async () => {
      if (searchTerm.trim().length >= 2) {
        try {
          const items = await storefrontApi.searchSuggestions(searchTerm);
          setSuggestions(items);
        } catch {
          setSuggestions([]);
        }
      } else {
        setSuggestions([]);
      }
    }, 250);
    return () => clearTimeout(handle);
  }, [searchTerm]);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!searchTerm.trim()) return;
    setSearchOpen(false);
    router.push(`/shop?search=${encodeURIComponent(searchTerm.trim())}`);
  };

  const isAdmin =
    session?.roles?.some((r) => ["Admin", "SuperAdmin", "OrderManager"].includes(r)) ?? false;

  return (
    <>
      {/* Announcement Bar */}
      <div className="bg-[#0B3825] px-4 py-2 text-center text-[11px] font-medium tracking-wide text-[#F8F3E7] sm:text-xs">
        <span className="inline-flex items-center justify-center gap-2">
          <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-[#C89B3C]" />
          <span className="truncate">{announcements[announcementIdx]}</span>
        </span>
      </div>

      {/* Sticky Two-Tier Editorial Header */}
      <header className="sticky top-0 z-40 border-b border-[#E5DFD2] bg-[#FCF9F2]/95 backdrop-blur-md">
        {/* Tier 1: Brand + Primary Links + Utility Actions */}
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-3 px-4 py-2.5 sm:px-6 lg:px-8">
          <div className="flex min-w-0 items-center gap-2.5">
            {/* Mobile / Tablet menu button */}
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              aria-label="Open navigation menu"
              className="shrink-0 rounded-lg p-1.5 text-[#202B23] hover:bg-[#E5DFD2]/50 lg:hidden"
            >
              <Menu className="h-5 w-5 sm:h-6 sm:w-6" />
            </button>

            {/* Brand Logo */}
            <Link href="/" className="flex shrink-0 items-center gap-2.5">
              <div className="relative h-9 w-9 overflow-hidden rounded-full border border-[#C89B3C]/60 bg-[#F8F3E7] sm:h-10 sm:w-10">
                <Image
                  src="/images/brand/moksha-logo.jpg"
                  alt="Moksha Harvest Logo"
                  fill
                  className="object-cover"
                />
              </div>
              <div className="min-w-0">
                <span className="font-editorial block whitespace-nowrap text-sm font-bold tracking-wide text-[#0B3825] sm:text-base lg:text-lg">
                  MOKSHA HARVEST
                </span>
                <span className="hidden whitespace-nowrap text-[9px] font-medium uppercase tracking-[0.18em] text-[#68736B] sm:block">
                  Pure • Natural • Authentic
                </span>
              </div>
            </Link>
          </div>

          {/* Center Primary Links (Spacious, never crowded) */}
          <nav
            className="hidden items-center gap-6 text-sm font-medium text-[#202B23] lg:flex xl:gap-8"
            aria-label="Primary Navigation"
          >
            <Link
              href="/"
              className={`whitespace-nowrap transition hover:text-[#0B3825] ${
                pathname === "/" ? "font-semibold text-[#0B3825]" : ""
              }`}
            >
              Home
            </Link>

            <div
              className="relative"
              onMouseEnter={() => setMegaOpen(true)}
              onMouseLeave={() => setMegaOpen(false)}
            >
              <div className="inline-flex items-center gap-0.5 py-1.5">
                <Link
                  href="/shop"
                  className={`whitespace-nowrap transition hover:text-[#0B3825] ${
                    pathname.startsWith("/shop") ? "font-semibold text-[#0B3825]" : ""
                  }`}
                >
                  Shop
                </Link>
                <button
                  type="button"
                  aria-label="Toggle shop categories menu"
                  aria-expanded={megaOpen}
                  onClick={() => setMegaOpen((v) => !v)}
                  className="rounded p-0.5 transition hover:text-[#0B3825]"
                >
                  <ChevronDown className="h-3.5 w-3.5" />
                </button>
              </div>

              {megaOpen && (
                <div className="absolute left-1/2 top-full z-50 w-[560px] -translate-x-1/2 rounded-2xl border border-[#E5DFD2] bg-[#FCF9F2] p-5 shadow-xl">
                  <div className="mb-3 flex items-center justify-between border-b border-[#E5DFD2] pb-2">
                    <span className="font-editorial text-base font-semibold text-[#0B3825]">
                      Shop by Category
                    </span>
                    <Link
                      href="/shop"
                      onClick={() => setMegaOpen(false)}
                      className="text-xs font-semibold text-[#71843C] hover:underline"
                    >
                      View All 19 Products
                    </Link>
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    {(categories ?? []).map((cat) => (
                      <Link
                        key={cat.id}
                        href={`/shop/${cat.slug}`}
                        onClick={() => setMegaOpen(false)}
                        className="flex items-center gap-3 rounded-xl p-2 transition hover:bg-[#F8F3E7]"
                      >
                        <div className="relative h-12 w-12 shrink-0 overflow-hidden rounded-lg border border-[#E5DFD2]">
                          <Image src={cat.imageUrl} alt={cat.name} fill className="object-cover" />
                        </div>
                        <div>
                          <div className="text-sm font-semibold text-[#202B23]">{cat.name}</div>
                          <div className="text-xs text-[#68736B]">{cat.productCount} products</div>
                        </div>
                      </Link>
                    ))}
                  </div>
                </div>
              )}
            </div>

            <Link
              href="/bulk-orders"
              className={`whitespace-nowrap transition hover:text-[#0B3825] ${
                pathname === "/bulk-orders" ? "font-semibold text-[#0B3825]" : ""
              }`}
            >
              Bulk Orders
            </Link>
            <Link
              href="/about"
              className={`whitespace-nowrap transition hover:text-[#0B3825] ${
                pathname === "/about" ? "font-semibold text-[#0B3825]" : ""
              }`}
            >
              About Us
            </Link>
            <Link
              href="/contact"
              className={`whitespace-nowrap transition hover:text-[#0B3825] ${
                pathname === "/contact" ? "font-semibold text-[#0B3825]" : ""
              }`}
            >
              Contact Us
            </Link>
          </nav>

          {/* Right Header Actions — always fits comfortably inside viewport */}
          <div className="flex shrink-0 items-center gap-1.5 sm:gap-2.5">
            <button
              type="button"
              onClick={() => setSearchOpen((v) => !v)}
              aria-label="Search products"
              className="rounded-lg p-2 text-[#202B23] transition hover:bg-[#E5DFD2]/50"
            >
              <Search className="h-5 w-5" />
            </button>

            <Link
              href={session ? (isAdmin ? "/admin" : "/account") : "/login"}
              aria-label="My Account"
              className="hidden items-center gap-1.5 rounded-lg px-2.5 py-2 text-sm font-medium text-[#202B23] transition hover:bg-[#E5DFD2]/50 sm:inline-flex"
            >
              <User className="h-4 w-4" />
              <span className="hidden md:inline">
                {session ? (isAdmin ? "Admin" : session.fullName.split(" ")[0]) : "Account"}
              </span>
            </Link>

            <Link
              href="/wishlist"
              aria-label="Wishlist"
              className="relative hidden rounded-lg p-2 text-[#202B23] transition hover:bg-[#E5DFD2]/50 sm:inline-flex"
            >
              <Heart className="h-5 w-5" />
              {(wishlist?.items?.length ?? 0) > 0 && (
                <span className="absolute -right-0.5 -top-0.5 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-[#801D35] px-1 text-[10px] font-bold text-white">
                  {wishlist?.items.length}
                </span>
              )}
            </Link>

            <button
              type="button"
              onClick={openCart}
              aria-label="Open shopping cart"
              className="relative inline-flex shrink-0 items-center gap-1.5 rounded-lg bg-[#0B3825] px-2.5 py-2 text-xs font-semibold text-[#F8F3E7] transition hover:bg-[#07281A] sm:px-3.5 sm:text-sm"
            >
              <ShoppingBag className="h-4 w-4" />
              <span className="hidden sm:inline">Cart</span>
              <span className="rounded-full bg-[#C89B3C] px-1.5 py-0.5 text-[11px] font-bold leading-none text-[#0B3825]">
                {cart?.totalItems ?? 0}
              </span>
            </button>
          </div>
        </div>

        {/* Tier 2: Clean Desktop Category Sub-Bar */}
        <div className="hidden border-t border-[#E5DFD2]/80 bg-[#F8F3E7]/85 lg:block">
          <div className="mx-auto flex max-w-7xl items-center justify-center gap-7 px-6 py-2 text-xs font-semibold tracking-wide text-[#593822] xl:gap-10">
            {NAV_CATEGORIES.map((cat) => {
              const active = pathname === cat.href;
              return (
                <Link
                  key={cat.slug}
                  href={cat.href}
                  className={`whitespace-nowrap transition hover:text-[#0B3825] ${
                    active ? "text-[#0B3825] underline decoration-[#C89B3C] decoration-2 underline-offset-4" : ""
                  }`}
                >
                  {cat.name}
                </Link>
              );
            })}
            <Link
              href="/orders"
              className={`whitespace-nowrap transition hover:text-[#0B3825] ${
                pathname === "/orders" || pathname.startsWith("/orders/")
                  ? "text-[#0B3825] underline decoration-[#C89B3C] decoration-2 underline-offset-4"
                  : ""
              }`}
            >
              My Orders
            </Link>
            <Link
              href="/track-order"
              className={`whitespace-nowrap transition hover:text-[#0B3825] ${
                pathname === "/track-order" ? "text-[#0B3825] underline decoration-[#C89B3C] decoration-2 underline-offset-4" : ""
              }`}
            >
              Track Order
            </Link>
          </div>
        </div>

        {/* Search Dropdown */}
        {searchOpen && (
          <div className="border-t border-[#E5DFD2] bg-[#FCF9F2] px-4 py-4">
            <div className="mx-auto max-w-3xl">
              <form onSubmit={handleSearchSubmit} className="relative flex gap-2">
                <input
                  type="search"
                  autoFocus
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  placeholder="Search mango pickle, groundnut chutney, moringa, ragi malt..."
                  className="min-w-0 flex-1 rounded-xl border border-[#E5DFD2] bg-white px-4 py-2.5 text-sm text-[#202B23] outline-none focus:border-[#0B3825]"
                />
                <button
                  type="submit"
                  className="shrink-0 rounded-xl bg-[#0B3825] px-4 py-2.5 text-sm font-semibold text-[#F8F3E7] sm:px-5"
                >
                  Search
                </button>
                <button
                  type="button"
                  onClick={() => setSearchOpen(false)}
                  aria-label="Close search"
                  className="shrink-0 rounded-xl border border-[#E5DFD2] px-3 text-[#68736B]"
                >
                  <X className="h-4 w-4" />
                </button>
              </form>

              {suggestions.length > 0 && (
                <div className="mt-3 grid gap-2 sm:grid-cols-2">
                  {suggestions.map((item) => (
                    <Link
                      key={item.id}
                      href={`/products/${item.slug}`}
                      onClick={() => setSearchOpen(false)}
                      className="flex items-center gap-3 rounded-xl border border-[#E5DFD2] bg-white p-2.5 hover:border-[#0B3825]"
                    >
                      <div className="relative h-12 w-12 shrink-0 overflow-hidden rounded-lg">
                        <Image src={item.primaryImageUrl} alt={item.name} fill className="object-cover" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="truncate text-sm font-semibold text-[#202B23]">{item.name}</div>
                        <div className="text-xs text-[#68736B]">
                          {item.categoryName} • {formatInr(item.startingPrice)}
                        </div>
                      </div>
                    </Link>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </header>

      {/* Mobile Navigation Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div className="fixed inset-0 bg-[#202B23]/50" onClick={() => setMobileOpen(false)} />
          <div className="relative z-10 flex h-full w-80 max-w-[85vw] flex-col bg-[#F8F3E7] p-5 shadow-2xl">
            <div className="flex items-center justify-between border-b border-[#E5DFD2] pb-4">
              <div>
                <span className="font-editorial block text-lg font-bold text-[#0B3825]">MOKSHA HARVEST</span>
                <span className="text-[10px] uppercase tracking-widest text-[#68736B]">
                  Pure • Natural • Authentic
                </span>
              </div>
              <button
                type="button"
                onClick={() => setMobileOpen(false)}
                aria-label="Close mobile menu"
              >
                <X className="h-5 w-5 text-[#202B23]" />
              </button>
            </div>
            <nav className="mt-4 flex flex-1 flex-col gap-1 overflow-y-auto text-sm font-medium">
              <Link href="/" onClick={() => setMobileOpen(false)} className="rounded-lg px-3 py-2.5 hover:bg-[#E5DFD2]/50">
                Home
              </Link>
              <Link href="/shop" onClick={() => setMobileOpen(false)} className="rounded-lg px-3 py-2.5 font-semibold text-[#0B3825] hover:bg-[#E5DFD2]/50">
                All Products
              </Link>
              {NAV_CATEGORIES.map((c) => (
                <Link
                  key={c.slug}
                  href={c.href}
                  onClick={() => setMobileOpen(false)}
                  className="rounded-lg px-3 py-2.5 pl-6 text-[#68736B] hover:bg-[#E5DFD2]/50 hover:text-[#202B23]"
                >
                  {c.name}
                </Link>
              ))}
              <Link href="/bulk-orders" onClick={() => setMobileOpen(false)} className="rounded-lg px-3 py-2.5 hover:bg-[#E5DFD2]/50">
                Bulk Orders
              </Link>
              <Link href="/orders" onClick={() => setMobileOpen(false)} className="rounded-lg px-3 py-2.5 hover:bg-[#E5DFD2]/50">
                My Orders
              </Link>
              <Link href="/track-order" onClick={() => setMobileOpen(false)} className="rounded-lg px-3 py-2.5 hover:bg-[#E5DFD2]/50">
                Track Order
              </Link>
              <Link href="/about" onClick={() => setMobileOpen(false)} className="rounded-lg px-3 py-2.5 hover:bg-[#E5DFD2]/50">
                About Us
              </Link>
              <Link href="/contact" onClick={() => setMobileOpen(false)} className="rounded-lg px-3 py-2.5 hover:bg-[#E5DFD2]/50">
                Contact Us
              </Link>
              <Link
                href={session ? (isAdmin ? "/admin" : "/account") : "/login"}
                onClick={() => setMobileOpen(false)}
                className="mt-3 rounded-lg bg-[#0B3825] px-4 py-2.5 text-center font-semibold text-[#F8F3E7]"
              >
                {session ? (isAdmin ? "Admin Dashboard" : "My Account") : "Sign In / Register"}
              </Link>
              {session && (
                <button
                  type="button"
                  onClick={async () => {
                    await logout();
                    setMobileOpen(false);
                    router.push("/login");
                  }}
                  className="mt-2 inline-flex items-center justify-center gap-2 rounded-lg border border-[#801D35]/40 bg-white px-4 py-2.5 font-semibold text-[#801D35] hover:bg-[#FDF2F4]"
                >
                  <LogOut className="h-4 w-4" /> Logout
                </button>
              )}
            </nav>
          </div>
        </div>
      )}

      {/* Mobile Bottom App Navigation */}
      <nav
        aria-label="Mobile quick navigation"
        className="no-print fixed bottom-0 left-0 right-0 z-30 grid grid-cols-5 border-t border-[#E5DFD2] bg-[#FCF9F2]/95 py-2 text-[11px] font-medium text-[#68736B] backdrop-blur-md lg:hidden"
      >
        <Link href="/" className="flex flex-col items-center gap-0.5 hover:text-[#0B3825]">
          <Home className="h-4 w-4" />
          <span>Home</span>
        </Link>
        <Link href="/shop" className="flex flex-col items-center gap-0.5 hover:text-[#0B3825]">
          <Store className="h-4 w-4" />
          <span>Shop</span>
        </Link>
        <Link href="/wishlist" className="relative flex flex-col items-center gap-0.5 hover:text-[#0B3825]">
          <Heart className="h-4 w-4" />
          <span>Wishlist</span>
        </Link>
        <button
          type="button"
          onClick={openCart}
          className="flex flex-col items-center gap-0.5 hover:text-[#0B3825]"
        >
          <ShoppingBag className="h-4 w-4" />
          <span>Cart ({cart?.totalItems ?? 0})</span>
        </button>
        <Link
          href={session ? (isAdmin ? "/admin" : "/account") : "/login"}
          className="flex flex-col items-center gap-0.5 hover:text-[#0B3825]"
        >
          <User className="h-4 w-4" />
          <span>{session && isAdmin ? "Admin" : "Account"}</span>
        </Link>
      </nav>
    </>
  );
}
