# Neon PostgreSQL Setup Guide — Moksha Harvest

Moksha Harvest uses **Neon** (serverless PostgreSQL) exclusively through the ASP.NET Core `.NET 10` backend (`MokshaHarvest.Infrastructure` with Npgsql + Entity Framework Core Code First).

> **Security Rule**: Never expose the Neon connection string to the Next.js frontend (`apps/web-frontend`). Only `apps/api-backend` communicates with Neon.

## 1. Create Your Neon Project & Branches

1. Sign in to [Neon Console](https://console.neon.tech) and create a project (e.g. `moksha-harvest`, region `ap-southeast-1` Mumbai/Singapore for low latency in India).
2. Create two branches:
   - `main` (Production)
   - `dev` (Development / Staging)

## 2. Connection Strings (Pooled vs Direct)

- **Runtime (`ConnectionStrings__DefaultConnection`)**: Use Neon's **pooled** connection string (`-pooler` hostname) with `SSL Mode=Require`:
  ```text
  Host=ep-xxxx-pooler.ap-southeast-1.aws.neon.tech;Database=moksha_harvest;Username=neondb_owner;Password=YOUR_PASSWORD;SSL Mode=Require;Trust Server Certificate=false
  ```
- **EF Core Migrations**: For `dotnet ef database update`, use the **direct** (non-pooler) endpoint if running DDL migrations directly, or run the generated SQL script:
  ```bash
  dotnet ef database update \
    --project apps/api-backend/MokshaHarvest.Infrastructure \
    --startup-project apps/api-backend/MokshaHarvest.Api \
    --connection "Host=ep-xxxx.ap-southeast-1.aws.neon.tech;Database=moksha_harvest;Username=neondb_owner;Password=YOUR_PASSWORD;SSL Mode=Require"
  ```

## 3. Code-First Migrations Included

The initial PostgreSQL migration is generated in:
- `apps/api-backend/MokshaHarvest.Infrastructure/Persistence/Migrations/`

When `MokshaHarvest.Api` starts in `Development`, `DbInitializer.SeedAsync` automatically applies pending migrations and seeds the 5 categories, 19 products (with demo development variants), shipping zones, and configurable store settings.

## 4. Backup & Point-in-Time Recovery

Neon provides continuous Write-Ahead Log (WAL) point-in-time recovery (PITR):
- Enable Neon's branch restore / snapshot retention window according to your Neon plan.
- Schedule regular `pg_dump` exports in CI or cloud cron to encrypted object storage prior to major schema migrations.
