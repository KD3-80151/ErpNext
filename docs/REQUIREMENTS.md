# Jewellery Shop ERP + AI Catalogue Photos — Requirements

> Build spec for Claude Code. Single jewellery shop in India, one owner + a few staff.
> **Constraint: everything must run on free tiers / free tools. No scaling needed now.**
> Keep the architecture simple so paid services can be swapped in later.

---

## 1. Goals

1. **ERP** — billing (GST + estimate), stock, customers, old-gold exchange, Girvi (gold loans), daily rates, reports.
2. **AI Photo Studio** — turn a phone photo of a jewellery piece into a clean catalogue image, and share catalogues with customers on WhatsApp.
3. Works on laptop and phone (installable PWA, no separate native app).
4. Hindi + English UI labels (English first, i18n-ready).

---

## 2. Tech Stack (all free)

| Layer | Choice | Free tier notes |
|---|---|---|
| Frontend + Backend | **Next.js 15 (App Router) + TypeScript** — one app, API via Route Handlers / Server Actions | — |
| UI | Tailwind CSS + shadcn/ui | Open source |
| Database | **Supabase Postgres** | Free: 500 MB DB |
| Auth | Supabase Auth (email + password) | Free |
| Image storage | Supabase Storage | Free: 1 GB |
| ORM | Drizzle ORM (or Prisma) | Open source |
| Hosting | **Vercel Hobby** | Free |
| Mobile | PWA (manifest + service worker), camera via `<input capture>` | Free |
| PDF invoices | `@react-pdf/renderer` or browser print CSS | Free |
| Barcodes / QR | `jsbarcode`, `qrcode` | Free |
| Background removal | **`@imgly/background-removal`** (runs in the browser, no server cost) | Free, open source |
| Image compositing | HTML Canvas (backgrounds, shadow, watermark, resize) | Free |
| AI "on model" images (Phase 3, optional) | Google Gemini API image model via AI Studio free tier | Check current free limits; keep behind a feature flag |
| WhatsApp | `wa.me` click-to-chat links + Web Share API (share PDF/images) | Free (no Business API) |
| Gold rate | **Manual daily entry** by owner (default). Optional free API later | Free |
| Charts | Recharts | Free |

**Rules**
- No paid APIs. Any external service must sit behind an interface (`/lib/services/*`) so it can be swapped later.
- Use Supabase Row Level Security (RLS). Everything is scoped to `shop_id` (future multi-shop).
- Money stored as integer paise; weights stored as `numeric(10,3)` grams.
- All secrets in `.env.local`; provide `.env.example`.

---

## 3. Users & Roles

- **Owner** — everything, including rates, reports, deleting/cancelling bills, settings.
- **Staff** — create bills/estimates, add stock, add customers, take photos. Cannot delete bills or see profit reports.

---

## 4. Data Model (Postgres)

```
shops(id, name, address, gstin, phone, logo_url, invoice_prefix, settings jsonb)
profiles(id -> auth.users, shop_id, name, role: owner|staff)

metal_rates(id, shop_id, date, metal: gold|silver|platinum, purity: 24K|22K|18K|14K|999|925,
            rate_per_gram_paise, created_by)          -- one row per metal/purity per day

categories(id, shop_id, name)                         -- Ring, Chain, Necklace, Earring, Bangle...
items(id, shop_id, tag_no unique, barcode, name, category_id, metal, purity,
      gross_wt, stone_wt, net_wt, huid,
      making_type: per_gram|percent|fixed, making_value,
      stone_charges_paise, other_charges_paise,
      status: in_stock|sold|reserved|on_approval,
      supplier, purchase_cost_paise, notes, created_at)
item_images(id, item_id, original_url, processed_url, is_primary, created_at)

customers(id, shop_id, name, phone, address, pan, aadhaar_last4, dob, anniversary, notes)

invoices(id, shop_id, invoice_no, type: tax_invoice|estimate, customer_id, date,
         subtotal_paise, discount_paise, old_gold_paise, cgst_paise, sgst_paise, igst_paise,
         round_off_paise, total_paise, paid_paise, balance_paise,
         status: draft|final|cancelled, created_by)
invoice_lines(id, invoice_id, item_id null, description, metal, purity, net_wt,
              rate_per_gram_paise, metal_value_paise, making_paise, stone_paise,
              other_paise, line_total_paise, hsn)
old_gold_entries(id, invoice_id, description, metal, purity, gross_wt, less_pct,
                 net_wt, rate_per_gram_paise, value_paise)
payments(id, shop_id, invoice_id null, girvi_id null, mode: cash|upi|card|bank|old_gold,
         amount_paise, reference, date)

girvi_loans(id, shop_id, loan_no, customer_id, start_date, principal_paise,
            interest_rate_pct_per_month, interest_type: simple, status: active|closed|auctioned,
            closed_date, notes)
girvi_items(id, girvi_id, description, metal, purity, gross_wt, net_wt,
            estimated_value_paise, photo_url)

expenses(id, shop_id, date, category, amount_paise, note)
audit_log(id, shop_id, user_id, action, entity, entity_id, data jsonb, created_at)
```

Generate SQL migrations + RLS policies + seed data (sample categories, 20 items, 5 customers, today's rates).

---

## 5. Modules & Features

### 5.1 Dashboard
- Today's gold/silver rates (big, editable by owner; warn if not set today).
- Today's sales, number of bills, cash vs UPI, items sold.
- Active Girvi count + total principal + loans overdue (> 12 months).
- Low-stock by category.

### 5.2 Daily Rates
- Owner enters rate per gram for each metal/purity each morning.
- Option: enter only 24K and auto-derive 22K (×0.916), 18K (×0.75) — editable.
- Bills always use the rate for the bill date; rate is copied onto each invoice line (history never changes).

### 5.3 Stock / Inventory
- Add item: tag no (auto), category, metal, purity, gross/stone/net weight (net = gross − stone, auto), HUID, making charge type/value, stone charges, photos.
- Print tag/label with barcode + tag no + net wt + purity (small thermal label layout, 50×25 mm, via browser print).
- Search by tag no, barcode scan (phone camera via `@zxing/browser`), name, category.
- Filters: status, category, metal, purity, weight range.
- Stock summary: total pieces and total net weight per metal/purity.

### 5.4 Billing (Tax Invoice + Estimate)
- Select/create customer (search by phone).
- Add items by scanning barcode or tag no; also allow a manual line (custom/order item).
- **Line price calc:**
  - `metal_value = net_wt × rate_per_gram`
  - `making = per_gram: net_wt × value | percent: metal_value × value% | fixed: value`
  - `line_total = metal_value + making + stone + other`
- Discount (amount or on making only).
- **Old gold exchange:** weight, purity, less % (melting loss), rate → deducted from bill.
- **GST:** default 3% on (taxable value); CGST 1.5% + SGST 1.5% intra-state, IGST 3% inter-state (based on customer state). Rate configurable in settings. HSN 7113 default.
- Estimate = same screen, no GST, different number series, can be converted to tax invoice.
- Split payments (cash + UPI + card + old gold), partial payment → balance due tracked on customer.
- Round off to nearest rupee.
- Output: A4 PDF and 80 mm thermal receipt layout; shop logo, GSTIN, HUID per line, amount in words (Indian format), terms.
- Share: download PDF, Web Share API, or `wa.me/91XXXXXXXXXX?text=` with bill summary.
- Invoice numbers: `PREFIX/2026-27/0001`, reset each financial year (April).
- Cancel invoice (owner only) → items go back to stock; logged in audit_log.

### 5.5 Customers
- Profile, purchase history, outstanding balance, Girvi loans.
- Birthday/anniversary list for this month (with WhatsApp greeting link).

### 5.6 Girvi (Gold Loan)
- New loan: customer, pledged items (description, weight, purity, photo), principal, monthly interest %.
- Interest = simple interest, calculated **per month** (part month counts as full month — make this a setting: full month / 15-day half month / per day).
- Loan screen shows: days elapsed, interest due today, total payable.
- Part payments (interest only or principal), close loan (return items), mark auctioned.
- Printable Girvi receipt/slip for customer.
- Overdue list.

### 5.7 Reports (owner only)
- Sales register (date range), GST summary (for GSTR-1/3B: taxable, CGST, SGST, IGST by month).
- Stock report (by category/metal/purity, weight + estimated value at today's rate).
- Item-wise profit (sale vs purchase cost).
- Girvi register, cash book (payments in, expenses out), customer outstanding.
- Export every report to CSV/Excel (`xlsx` package).

### 5.8 Settings
- Shop details, logo, GSTIN, state, invoice prefix, GST %, Girvi interest rules, label size, users (invite staff).

### 5.9 Backup
- Owner button: export all tables as JSON/CSV zip.
- Note in README: how to enable Supabase backups later.

---

## 6. AI Photo Studio

Goal: phone photo → clean, consistent catalogue image, **without changing the jewellery itself**.

### 6.1 Phase 2 — Free, in-browser pipeline (build this)
1. Capture/upload photo (from item page or standalone).
2. Auto-crop + rotate + brightness/contrast/sharpen sliders (Canvas).
3. **Remove background** with `@imgly/background-removal` (runs on device, model downloaded once, cached).
4. Place on a background template:
   - Pure white (for marketplaces), soft grey gradient, black velvet, maroon velvet, beige silk, marble — background images stored in `/public/backgrounds`.
   - Add soft drop shadow, centre and scale the piece, padding.
5. Overlay: shop logo watermark (position/opacity setting), optional text (tag no, weight, purity, "22K BIS Hallmark"). Price optional (off by default).
6. Export sizes: Square 1080×1080 (Instagram/WhatsApp), 1080×1350 portrait, 2000×2000 white (marketplace).
7. Save original + processed to Supabase Storage (compress to WebP, max ~300 KB to stay within 1 GB free storage).
8. Batch mode: select multiple photos → same template applied to all.

### 6.2 Catalogue sharing
- Create a catalogue: choose items (filter by category/weight) → generates:
  - A public read-only web page `/c/[slug]` (images, tag no, weight, purity; price optional) with a "Enquire on WhatsApp" button per item.
  - A PDF catalogue (grid layout, shop branding).
- Share link via `wa.me` or Web Share API.
- Catalogue can expire (setting) and only shows items still `in_stock`.

### 6.3 Phase 3 — Generative AI (optional, behind feature flag `ENABLE_GEN_AI`)
- "On model" / lifestyle shots using Gemini image API free tier (key in `.env`).
- Service interface `ImageGenService` so it can later switch to Replicate / fal.ai / own GPU.
- **Must** show original and AI image side by side; staff must tick "design looks accurate" before it can be saved to the catalogue.
- Rate-limit per day to stay within free quota; show remaining count.

---

## 7. Non-functional

- Mobile-first responsive UI; billing screen must work fast on a phone.
- PWA installable; offline: show cached stock list and today's rates (billing needs online for now).
- Indian formatting: ₹, lakhs/crores grouping (`en-IN`), dates DD-MM-YYYY, IST timezone.
- Input validation with Zod on every form and API.
- Audit log for create/edit/cancel of invoices, rates, Girvi.
- Basic tests: Vitest for price/GST/old-gold/Girvi interest calculations (these must be unit-tested).
- Clean README: setup Supabase project, env vars, run migrations, deploy to Vercel.

---

## 8. Folder Structure (suggested)

```
/app
  /(auth)/login
  /(app)/dashboard, /rates, /stock, /billing, /customers, /girvi, /reports, /photos, /catalogues, /settings
  /c/[slug]                 # public catalogue
  /api/...                  # route handlers
/components                 # ui + feature components
/lib
  /db (drizzle schema, queries)
  /calc (pricing.ts, gst.ts, oldgold.ts, girvi.ts)   # pure functions + tests
  /services (storage.ts, imageGen.ts, whatsapp.ts, goldRate.ts)
  /pdf (invoice, girvi slip, catalogue)
/supabase/migrations
/public/backgrounds
```

---

## 9. Build Phases

**Phase 1 — ERP core (MVP)**
1. Project setup, Supabase, auth, roles, shop settings.
2. Daily rates.
3. Stock + tag printing + barcode scan.
4. Customers.
5. Billing (tax invoice + estimate + old gold + payments + PDF + WhatsApp share).
6. Dashboard + basic sales/GST report.

**Phase 2 — Photo Studio + Catalogue**
7. Background removal + templates + watermark + export.
8. Item photos linked to stock; batch processing.
9. Public catalogue page + PDF catalogue.

**Phase 3 — Extras**
10. Girvi module.
11. Full reports + Excel export + backup.
12. Optional Gen-AI images (feature flag).

Work phase by phase. After each phase: run tests, run the app, and list what was built + what's next.

---

## 10. Later (when moving to paid)

- WhatsApp Business API (Interakt/Gupshup/WATI) for automatic bill sending.
- Live gold rate API.
- GST e-invoice / e-way bill API.
- Paid image AI (Photoroom / Replicate) or own GPU.
- Supabase Pro (backups, more storage), multi-branch support.