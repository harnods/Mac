# Machitori

Internal operations app for **Machimoto** café (Ruko DelRey Biztown, BSD). One app covers the POS, inventory, recipes and costing, purchasing, HR and payroll, plus the customer-facing ordering pages.

## Tech stack

- **Next.js 16** (App Router; request handling in `src/proxy.ts`), React 19, TypeScript
- **Pixel 3** (Mekari, DT2.4 Enterprise) React components and tokens in `src/pixel` — the design system; see `src/pixel/README.md`
- Tailwind CSS 4 + shadcn/ui on pages not yet rebuilt on Pixel
- **Supabase**: Postgres, Auth, Storage and row-level security. The schema lives in `supabase/migrations/`.
- **Vercel** hosting (`sin1` region)
- **Anthropic SDK** for the Telegram bot assistant
- **Vitest** for tests (mostly RLS and schema checks in `tests/`)

> This Next.js version has breaking changes from older releases. Read `AGENTS.md` and the bundled docs in `node_modules/next/dist/docs/` before writing Next.js code.

## Features

### Back office (`src/app/(app)/`)

| Area | What it does |
|---|---|
| **Inventory** | Ingredients, assets, prep items, products, categories, units with conversions, locations |
| **Stock** | Adjustments, stock counts, daily counts with templates, stock ledger |
| **Recipes** | Recipes per product with yield, weight, substitutes and bar/kitchen station; COGS calculation (`src/lib/cogs.ts`) |
| **Prep orders** | Production orders for prep items, scoped by station |
| **Purchasing** | Purchase requests, purchases, suppliers, Telegram purchase input |
| **Orders (POS)** | New order, kitchen and bar screens, bills and split bills, table QR codes, online orders, receipt printing (ESC/POS and Bluetooth) |
| **Sales & reports** | Sales entries (deduct stock), sales and service-charge reports |
| **HR & payroll** | Crew, attendance, shifts, schedules and roster patterns, overtime, time off, formula-based payroll components, payroll runs and payslips, recruitment |
| **Settings** | Users, roles and granular permissions (`src/lib/permissions.ts`), tables, payment methods, loyalty points |

### Public and supporting apps

| Path | What it is |
|---|---|
| `/order`, `/takeaway` | Customer menu for dine-in (table QR) and takeaway, with DOKU payments (`/api/doku/notify`) or a built-in mock QRIS |
| `/me` | Crew self-service portal: attendance, schedule, overtime, payslips, profile |
| `/apply` | Public job application form that feeds recruitment |
| `/landing` | Landing page |
| `/api/telegram/webhook` | Telegram bot (`src/lib/telegram/`): purchase input, recipe/stock/attendance/schedule questions answered with Claude, and admin data changes with confirmation |
| `/api/mcp` | MCP endpoint with OAuth, so Claude and other agents can read and update Machitori data |
| `mcp-server/` | Standalone MCP server package (stdio or SSE, 40+ tools). See `mcp-server/README.md`. |

## Project layout

```
src/
  app/(app)/     back-office pages
  app/actions/   server actions
  app/api/       route handlers (DOKU, Telegram, MCP, uploads)
  pixel/         design system: components, patterns, icons, tokens, rules (import from @/pixel)
  components/    feature components (shadcn leftovers in components/ui)
  lib/           domain logic (payroll, attendance, COGS, units, printers, telegram, mcp, ops)
  proxy.ts       Supabase session refresh
supabase/migrations/   database schema (source of truth)
scripts/               local tooling
tests/                 Vitest tests
mcp-server/            standalone MCP server
DESIGN.md              UI rules (points to src/pixel for Pixel pages)
```

## Local development

Local is the staging environment. It runs against a local Supabase stack in Docker, never against production.

**Requirements:** Node.js, Docker, the [Supabase CLI](https://supabase.com/docs/guides/local-development) and Python 3 (used by the run script).

1. Install dependencies:
   ```bash
   npm install
   ```
2. Copy `.env.example` to `.env.local` and point it at the local Supabase (`NEXT_PUBLIC_SUPABASE_URL=http://127.0.0.1:54321`). The run script fills in the Supabase keys.
3. Start everything:
   ```bash
   bash scripts/run-local.sh
   ```
   This starts local Supabase if needed, writes the local JWT keys into `.env.local`, syncs the demo login users and restarts the dev server.

   - App: http://localhost:3006
   - Supabase Studio: http://127.0.0.1:54323

### Useful commands

| Command | Purpose |
|---|---|
| `npm run dev` | Dev server on port 3006 |
| `npm run build` | Production build |
| `npm run lint` | ESLint |
| `npm test` | Run Vitest once (`npm run test:watch` for watch mode) |
| `supabase db reset` | Rebuild the local database from migrations |
| `node scripts/seed-users.mjs` | Create the admin/staff login users (run after a reset) |
| `node scripts/telegram-poll.mjs` | Forward Telegram updates to the local webhook. Use a separate bot token for local. |
| `node scripts/pull-prod-to-local.mjs` | Copy production data into the local database |

## Environment variables

See `.env.example` for the full list with comments. The main groups:

- **Supabase:** `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`
- **Payments:** `PAYMENT_PROVIDER` (`doku` or unset for mock QRIS), `DOKU_ENV`, `DOKU_CLIENT_ID`, `DOKU_SECRET_KEY`, `ORDER_BASE_URL`
- **Telegram bot:** `TELEGRAM_BOT_TOKEN`, `TELEGRAM_BOT_USERNAME`, `TELEGRAM_WEBHOOK_SECRET`, `APP_BASE_URL`, `ANTHROPIC_API_KEY`, `TELEGRAM_PARSE_MODEL`
- **MCP OAuth:** `MCP_OAUTH_SECRET` (and `MCP_OAUTH_SECRET_OLD` during rotation)

## Database changes

- Add a new file in `supabase/migrations/` for every schema change, then run `supabase db reset` and `node scripts/seed-users.mjs` locally.
- Local is **not** linked to the production project. Do not run `supabase link` or `supabase db push` against it. Apply migrations to production by hand in the Supabase dashboard SQL Editor.

## Deployment

Production runs on Vercel with its own Supabase project, and production environment variables are set in Vercel. Deploys are done manually when a release is ready.
