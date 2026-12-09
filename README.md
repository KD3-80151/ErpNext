# Jewellery ERP

Billing, stock, girvi and catalogue app for a jewellery shop.
Next.js 15 (App Router) · TypeScript · Tailwind CSS · shadcn/ui · Supabase (Auth + Postgres) · Drizzle ORM.

> Live: https://erpnext-ecru.vercel.app (Vercel project `erpnext`; every `git push` deploys).
>
> Status: **Phase 1 done (Steps 1–9) + Steps 10–12 (photo studio, backdrops, batch, catalogues) + Steps 15–17 (full reports with Excel, backup, staff logins and permissions, activity log, Hindi labels, optional AI photos)**. Girvi (Steps 13–14) is on hold: login, settings and rates (gold per gram, silver per kg, own purities like 60%), stock, labels and scanning, customers, bill maths, billing, invoice PDF / 80 mm receipt / WhatsApp, dashboard with live market rate, reports with Excel export, installable app. To put it online, follow `docs/DEPLOY.md`.

## Setup

### 1. Requirements
- Node.js 20 or newer (`node -v`)
- A Supabase project (free tier is fine)

### 2. Install packages
```bash
npm install
```

### 3. Environment variables
Copy the example file and fill it in:
```bash
cp .env.example .env.local
```
| Variable | Where to find it in Supabase |
|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | Project Settings → API → Project URL |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Project Settings → API → `anon` `public` key |
| `SUPABASE_SERVICE_ROLE_KEY` | Project Settings → API → `service_role` key (secret, not used yet) |
| `DATABASE_URL` | **Connect** button (top of dashboard) → *Transaction pooler* URI (port **6543**). Put your DB password in place of `[YOUR-PASSWORD]`. Not the Session pooler (5432): it allows only 15 clients, which Vercel runs out of. |

`.env.local` is git-ignored. Never commit it.

### 4. Create the database tables
```bash
npm run db:migrate
```
This runs the SQL in `db/migrations/`:
- `0000_init.sql`: `shops` and `profiles` tables (role = `owner` / `staff`)
- `0001_rls_and_signup.sql`: Row Level Security policies, plus a trigger that makes the **first** signed-up user the owner of a new shop

### 5. Supabase Auth settings
Supabase Dashboard → **Authentication**:
- **Sign In / Providers → Email**: make sure Email is enabled.
- **Confirm email**:
  - *Easiest for testing:* turn it **off**. Sign-up then logs you in immediately.
  - If you leave it **on**, Supabase emails a link. Set **URL Configuration → Site URL** to `http://localhost:3000` and add `http://localhost:3000/auth/callback` to **Redirect URLs**.

### 6. Run
For daily use (fast, and works on phones on the same Wi-Fi, including the camera):
```bash
npm run build
npm run shop
```
It prints the laptop and phone addresses. The first time, the browser warns the connection is not private; choose Advanced → Proceed.

While changing code, use `npm run dev` instead and open http://localhost:3000.

## How sign-up works
- The **first** person to sign up creates the shop and becomes its **owner**.
- After that, the "Create account" link disappears and `/signup` shows "Shop already set up".
- Staff invites come in Step 16. Until then, anyone else who signs up gets a "No shop access" screen.

## Scripts
| Command | What it does |
|---|---|
| `npm run dev` | Start dev server on http://localhost:3000 |
| `npm run build` / `npm start` | Production build / serve |
| `npm run shop` | Run the built app over https for laptop + phone (after `npm run build`) |
| `npm run lint` | ESLint |
| `npm test` | Unit tests for the bill maths (`lib/calc`) |
| `npm run db:generate` | Create a new migration after editing `db/schema.ts` |
| `npm run db:migrate` | Apply migrations to Supabase |
| `npm run db:studio` | Browse the database in Drizzle Studio |

## Project layout
```
app/
  (app)/            protected pages (dashboard, rates, stock, billing, customers, girvi, photos, reports, settings)
  (app)/layout.tsx  checks login, loads profile + shop, renders sidebar / bottom nav
  login/ signup/    auth pages
  auth/actions.ts   login / signup / logout server actions
  auth/callback/    email confirmation link handler
components/         app-nav (sidebar + mobile bottom nav), shadcn/ui in components/ui
db/                 Drizzle schema, client, SQL migrations
lib/supabase/       Supabase clients (browser, server, middleware)
middleware.ts       refreshes session; redirects logged-out users to /login
```

## Security notes
- RLS is enabled on every table. Users can read only their own shop's data. Only the owner can update the shop or profiles.
- `db/index.ts` (Drizzle) connects as the database owner and **bypasses RLS**. Use it only on the server, and always filter by the user's `shop_id`.

## Backups
- **In the app:** Settings → Backup → *Download backup* (owner only) gives a zip of all the shop's data as JSON and CSV.
  Do this weekly and keep the file somewhere safe (Google Drive, a pen drive).
- **In Supabase:** the free plan does not keep automatic backups you can restore yourself. The Pro plan adds daily
  backups (Dashboard → Database → Backups), and *Point-in-time recovery* can be added on top. Until then, rely on the
  weekly download above.
- Photos live in Supabase Storage (bucket `item-photos`) and are not inside the zip.

## AI model photos (optional, Step 17)
Off unless `ENABLE_GEN_AI` is set (also in Vercel → Settings → Environment Variables):
- `ENABLE_GEN_AI=true` and `GEMINI_API_KEY=…` (from https://aistudio.google.com → Get API key) to use Google Gemini.
  Check in AI Studio that your key can make images for free; if Google asks for billing, it would cost money.
- `ENABLE_GEN_AI=mock` is a test mode that makes tinted copies on the server, to try the screens without a key.
- `GEN_AI_DAILY_LIMIT` (default 20) caps how many pictures the shop makes per day.
