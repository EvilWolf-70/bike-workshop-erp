# Supabase Setup Guide

This project uses [Supabase](https://supabase.com) as the backend database and API layer. The React frontend talks to Supabase through the service layer in `src/services/api/`.

## 1. Create a Supabase project

1. Go to [supabase.com/dashboard](https://supabase.com/dashboard) and create a new project.
2. Wait for the database to finish provisioning.

## 2. Run the schema migration

In the Supabase Dashboard, open **SQL Editor** and run these files in order:

1. `supabase/migrations/001_initial_schema.sql` — creates all tables, functions, and RLS policies
2. `supabase/seed.sql` — inserts the same dummy data that was in the mock services

Alternatively, if you use the [Supabase CLI](https://supabase.com/docs/guides/cli):

```bash
supabase login
supabase link --project-ref your-project-ref
supabase db push
psql "$DATABASE_URL" -f supabase/seed.sql
```

## 3. Configure environment variables

```bash
cp .env.example .env
```

Edit `.env` with your project credentials from **Project Settings → API**:

```
VITE_SUPABASE_URL=https://xxxxx.supabase.co
VITE_SUPABASE_ANON_KEY=eyJhbGciOi...
```

## 4. Start the frontend

```bash
npm install
npm run dev
```

## Database schema

| Table | Description |
|-------|-------------|
| `customers` | Workshop customers |
| `vehicles` | Bikes/scooters linked to customers |
| `inventory_items` | Parts and consumables stock |
| `job_cards` | Service job cards with parts as JSONB |
| `bills` | Invoices snapshotted from job cards |
| `workshop_profile` | Singleton workshop settings (id = 1) |

### Key relationships

```
customers ──< vehicles ──< job_cards ──< bills
inventory_items (referenced in job_card.parts JSON via inventoryItemId)
```

### Database functions

- `next_job_card_number()` — auto-generates `JC-1043`, etc.
- `next_invoice_number()` — auto-generates `INV-1002`, etc.
- `create_bill_with_stock(...)` — atomically creates a bill and decrements inventory

## Frontend ↔ backend mapping

The service files in `src/services/api/` are the **only** integration point. Each function maps 1:1 to Supabase queries:

| Service file | Supabase tables / RPC |
|--------------|----------------------|
| `customerService.ts` | `customers`, joins with `vehicles`, `job_cards`, `bills` for stats |
| `vehicleService.ts` | `vehicles`, joins with `customers`, `job_cards` |
| `jobCardService.ts` | `job_cards`, RPC `next_job_card_number` |
| `billingService.ts` | `bills`, RPC `create_bill_with_stock` |
| `inventoryService.ts` | `inventory_items` |
| `settingsService.ts` | `workshop_profile` |
| `reportsService.ts` | Aggregates via the services above (unchanged) |

Row mappers in `src/lib/mappers.ts` convert snake_case DB columns to camelCase TypeScript types.

## Security note

RLS is enabled with permissive policies for the MVP (no authentication yet). When you add auth, replace the open policies with user-scoped rules.
