# Deployment & Operations Guide — Moksha Harvest

## 1. Environment Variables Checklist

### Backend (`apps/api-backend`)
| Variable | Purpose | Required in Prod |
|---|---|---|
| `ConnectionStrings__DefaultConnection` | Neon PostgreSQL pooled SSL connection string | Yes |
| `Jwt__Secret` | 64+ character cryptographic signing secret | Yes |
| `Jwt__Issuer` / `Jwt__Audience` | JWT validation issuer & audience | Yes |
| `Cors__AllowedOrigins__0` | Production storefront origin (`https://mokshaharvest.in`) | Yes |
| `Razorpay__KeyId` / `KeySecret` / `WebhookSecret` | Razorpay merchant & webhook verification | Yes |
| `WhatsApp__AccessToken` / `PhoneNumberId` / `WebhookVerifyToken` / `AppSecret` | Meta WhatsApp Cloud API | Optional (falls back to dev logger if unset) |
| `Email__Host` / `Port` / `Username` / `Password` / `FromAddress` | SMTP transactional email | Optional (falls back to dev logger if unset) |
| `Cloudinary__CloudName` / `ApiKey` / `ApiSecret` | Product media storage | Optional (local `/uploads` fallback) |

### Frontend (`apps/web-frontend`)
- `NEXT_PUBLIC_API_BASE_URL`: Public HTTPS URL of ASP.NET Core API
- `NEXT_PUBLIC_RAZORPAY_KEY_ID`: Razorpay public Key ID
- `NEXT_PUBLIC_SITE_URL`: Canonical storefront URL (used for Open Graph & `sitemap.xml`)
- `NEXT_PUBLIC_WHATSAPP_NUMBER`: `919482893969`

## 2. Production Build Commands

### Backend (.NET 10)
```bash
cd apps/api-backend
dotnet restore MokshaHarvest.slnx
dotnet publish MokshaHarvest.Api/MokshaHarvest.Api.csproj -c Release -o ./publish
```

### Frontend (Next.js)
```bash
cd apps/web-frontend
pnpm install --frozen-lockfile
pnpm exec tsc --noEmit
pnpm run build
pnpm start
```

## 3. Render (Backend) & Vercel (Frontend) Deployment

### Backend on Render (`render.yaml`)
The root [render.yaml](file:///d:/MokshaHarvest/render.yaml) configures `moksha-harvest-api` using `apps/api-backend/Dockerfile`. In the Render Dashboard, set the secret environment variables (`sync: false`):
- `ConnectionStrings__DefaultConnection` (Neon PostgreSQL pooled SSL connection string)
- `Jwt__Secret`
- `Cors__AllowedOrigins__0` (your Vercel URL, e.g. `https://moksha-harvest.vercel.app`)
- `Razorpay__KeyId` (Public Key ID)
- `Razorpay__KeySecret` (Keep secret — backend only!)
- `Razorpay__WebhookSecret`

### Frontend on Vercel (`apps/web-frontend`)
Because this storefront uses **Next.js App Router** (not Vite), set Next.js public variables in Vercel Project Settings (never put `KeySecret` in `NEXT_PUBLIC_*` or `VITE_*` frontend variables):
- `NEXT_PUBLIC_API_BASE_URL` = `https://your-render-service.onrender.com`
- `NEXT_PUBLIC_RAZORPAY_KEY_ID` = your Razorpay Key ID (public key only)
- `NEXT_PUBLIC_SITE_URL` = `https://your-vercel-domain.vercel.app`
- `NEXT_PUBLIC_WHATSAPP_NUMBER` = `919482893969`

## 4. Health Checks & Monitoring
- Backend exposes `/health` (checks ASP.NET Core process + Neon PostgreSQL `NpgSql` connectivity).
- Structured JSON/console logging is configured via Serilog.

## 4. Custom Domain & SSL
- Host `apps/web-frontend` behind Azure Container Apps / Azure App Service / Vercel with TLS 1.2+ enforced.
- Host `apps/api-backend` on Azure Container Apps / App Service with HTTPS redirection and `HSTS` enabled in `Production`.
- Configure Razorpay webhook URL to `https://api.yourdomain.com/api/v1/payments/webhook` (`payment.captured`, `order.paid`, `payment.failed`).
- Configure Meta WhatsApp webhook URL to `https://api.yourdomain.com/api/v1/whatsapp/webhook`.
