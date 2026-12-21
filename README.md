# Moksha Harvest — Full-Stack E-Commerce Platform

**Pure • Natural • Authentic** — *Made with Care for Better Living*

Production-oriented monorepo e-commerce application for **Moksha Harvest**, built with **Next.js (App Router, TypeScript, Tailwind CSS)** and **ASP.NET Core .NET 10 LTS Clean Architecture** backed by **Neon PostgreSQL**.

---

## Monorepo Architecture

```text
moksha-harvest/
├── apps/
│   ├── web-frontend/          # Next.js 16 App Router + TypeScript + Tailwind CSS + TanStack Query + Zustand
│   └── api-backend/           # .NET 10 ASP.NET Core Web API (Clean Architecture)
│       ├── MokshaHarvest.Domain/
│       ├── MokshaHarvest.Application/
│       ├── MokshaHarvest.Infrastructure/
│       ├── MokshaHarvest.Api/
│       └── MokshaHarvest.Tests/
├── docs/
│   ├── NEON_SETUP.md
│   ├── DEPLOYMENT_GUIDE.md
│   └── ASSET_AND_CLIENT_CHECKLIST.md
├── scripts/
├── .github/workflows/ci.yml
└── docker-compose.yml
```

## Implemented Catalogue (5 Categories, 19 Products)
1. **Homemade Pickles**: Mango Pickle, Lemon Pickle, Green Chilli Pickle, Red Chilli Pickle
2. **Traditional Chutney Powders**: Groundnut Chutney Powder, Flax Seed Chutney Powder, Kadle Kobri Chutney Powder, Niger Seeds Chutney Powder
3. **Healthy Powders**: Amla Powder, Moringa Powder, Tulsi Powder, Methi Powder, Papaya Pulp Powder, Carrot Powder, Beetroot Powder, Pomegranate Powder
4. **Freeze-Dried Fruits**: Freeze-Dried Strawberry Slices, Freeze-Dried Jamoon Fruit Cubes
5. **Millets & Malt**: Ragi Millets Malt (all 15 ingredients: Ragi, Black Gram, Sesame, Horse Gram, Wheat, Soyabean, Methi, Pearl Millets, Foxtail Millet, Green Gram, Red Rice, White Jowar, Red Gram, Barley, Ajwain, plus allergen declarations)

## Key Features
- **Storefront**: 14-section editorial homepage, sticky header with category mega-menu and live search suggestions, mobile bottom app bar, product filters/sorting/quick view, product detail pages with image zoom, PIN code delivery checker, ingredients, allergens, genuine reviews, and WhatsApp links (`https://wa.me/918073848154`).
- **Cart, Wishlist & Checkout**: Persistent guest & customer carts/wishlists with automatic login merge, coupon validation, Indian PIN & mobile validation, atomic inventory reservation (prevents overselling), Razorpay server-side order & HMAC signature + idempotent webhook verification, COD support, and printable HTML GST invoices.
- **Customer & Admin Dashboards**: Order history, order tracking timeline, cancellations, returns, saved addresses, and full Admin Portal (Overview metrics, 7-day trend, Products, Batch Inventory adjustments, Orders & Shipment tracking, Refunds, Coupons, Enquiries, CSV Sales Export, and Store/FSSAI/GSTIN settings).
- **Security**: ASP.NET Core Identity, JWT access tokens + HttpOnly rotating refresh token cookies, role-based authorization (`Customer`, `Admin`, `SuperAdmin`, `OrderManager`), FluentValidation, rate limiting, security headers, and audit logging.

---

## Local Development Setup

### 1. Backend (.NET 10 + Neon / Local PostgreSQL)
```bash
cd apps/api-backend
cp .env.example .env   # Configure ConnectionStrings__DefaultConnection & Jwt__Secret
dotnet restore --configfile NuGet.Config MokshaHarvest.slnx
dotnet run --project MokshaHarvest.Api
```
Swagger UI is available at `http://localhost:5050/swagger` (in `Development`), and health checks at `/health`.

> **Development Seed Accounts** (created only when `ASPNETCORE_ENVIRONMENT=Development` or `Testing`):
> - Admin (`SuperAdmin` / `Admin`): `admin@mokshaharvest.local` / `Moksha@Admin2026!`
> - Customer: `customer@mokshaharvest.local` / `Moksha@User2026!`

### 2. Frontend (Next.js)
```bash
cd apps/web-frontend
cp .env.example .env.local
pnpm install
pnpm dev
```
Open `http://localhost:3000`.

### 3. Docker Compose (Full Local Stack)
```bash
docker compose up --build
```

---

## Testing
- **Backend (xUnit)**:
  ```bash
  dotnet test apps/api-backend/MokshaHarvest.slnx
  ```
- **Frontend Typecheck & Production Build**:
  ```bash
  cd apps/web-frontend && pnpm exec tsc --noEmit && pnpm run build
  ```
- **Playwright E2E**:
  ```bash
  cd apps/web-frontend && npx playwright test
  ```

---

## External Integrations & Client Approval Status
See [docs/ASSET_AND_CLIENT_CHECKLIST.md](docs/ASSET_AND_CLIENT_CHECKLIST.md) for items requiring live merchant credentials (Razorpay, Meta WhatsApp Cloud API, SMTP, Cloudinary, Neon branch URL) and client sign-off (FSSAI, GSTIN, packaging assets, final commercial weights and pricing).
