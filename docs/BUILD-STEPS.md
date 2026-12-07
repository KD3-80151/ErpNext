\# Step-by-Step Build Guide (for Claude Code)



Build the jewellery ERP \*\*one small step at a time\*\*. Each step = one Claude Code session.

Finish a step, test it yourself, commit, then `/clear` and start the next step.



\---



\## 0. One-time setup (do this yourself, \~30 min)



\### Install on your computer

1\. \*\*Node.js 20+\*\* — https://nodejs.org (LTS)

2\. \*\*Git\*\* — https://git-scm.com

3\. \*\*VS Code\*\* (optional but helpful) — https://code.visualstudio.com

4\. \*\*Claude Code\*\* — follow the official install guide at https://docs.claude.com (Claude Code section)



\### Create free accounts

1\. \*\*GitHub\*\* — https://github.com (to save your code)

2\. \*\*Supabase\*\* — https://supabase.com → New project → note down:

&#x20;  - Project URL

&#x20;  - `anon` public key

&#x20;  - `service\_role` key (keep secret)

&#x20;  - Database password

3\. \*\*Vercel\*\* — https://vercel.com (sign in with GitHub; needed from Step 7)



\### Create the project folder

```bash

mkdir jewellery-erp

cd jewellery-erp

git init

mkdir docs

```

Put these files in the folder:

\- `docs/REQUIREMENTS.md` ← the requirements file (jewellery-erp-requirements.md, renamed)

\- `docs/BUILD-STEPS.md` ← this file

\- `CLAUDE.md` ← project rules file (in the project root, not in docs)



Then run:

```bash

claude

```



\---



\## How to work each step



1\. Start Claude Code in the project folder: `claude`

2\. Choose model: `/model` → \*\*Sonnet 5.5\*\* for easy steps, \*\*Opus 5.5\*\* for steps marked 🧠

3\. Paste the step's prompt (below).

4\. Answer Claude's questions, approve changes.

5\. When done: run `npm run dev`, open http://localhost:3000 and test it yourself.

6\. Save:

&#x20;  ```bash

&#x20;  git add .

&#x20;  git commit -m "Step X done"

&#x20;  ```

7\. Tick the step in the checklist at the bottom, then type `/clear` before the next step.

8\. Check usage anytime with `/usage`.



If something breaks: describe exactly what you clicked and what error you saw, and paste the error text.



\---



\## PHASE 1 — ERP Core



\### Step 1 — Project setup + login  (Sonnet)

```

Read docs/REQUIREMENTS.md and CLAUDE.md. We are doing ONLY Step 1 from docs/BUILD-STEPS.md.



Set up the project:

\- Next.js 15 (App Router, TypeScript), Tailwind, shadcn/ui

\- Supabase connection (I will give keys in .env.local; create .env.example)

\- Drizzle ORM set up with Supabase Postgres

\- Tables: shops, profiles (with role owner/staff) + RLS policies

\- Login page (email + password via Supabase Auth), logout, protected app layout

\- Sidebar/bottom-nav layout with empty pages: Dashboard, Rates, Stock, Billing, Customers, Girvi, Photos, Reports, Settings

\- First signed-up user becomes owner of a new shop

\- Mobile-first layout

\- README with setup steps



Do not build any other module yet. When done, tell me exactly how to run and test it.

```

✅ Test: sign up, log in, see the sidebar, log out.



\---



\### Step 2 — Shop settings + daily rates  (Sonnet)

```

Read docs/REQUIREMENTS.md and CLAUDE.md. We are doing ONLY Step 2 from docs/BUILD-STEPS.md.



Build:

\- Settings page: shop name, address, phone, GSTIN, state, logo upload (Supabase Storage), invoice prefix, GST % (default 3)

\- metal\_rates table + Rates page (section 5.2): enter today's rate per gram for gold/silver by purity, option to auto-derive 22K/18K from 24K, rate history list

\- Show today's rates on the Dashboard; warning if today's rate not set

\- Owner-only for editing rates and settings

```

✅ Test: set shop details, upload logo, enter today's rate, see it on dashboard.



\---



\### Step 3 — Stock / inventory  (Sonnet)

```

Read docs/REQUIREMENTS.md and CLAUDE.md. We are doing ONLY Step 3 from docs/BUILD-STEPS.md.



Build section 5.3 Stock:

\- categories + items tables (seed default categories: Ring, Chain, Necklace, Earring, Bangle, Bracelet, Pendant, Mangalsutra, Coin, Other)

\- Add/edit item form: auto tag no, category, metal, purity, gross/stone/net weight (net auto), HUID, making charge type + value, stone charges, purchase cost, notes

\- Stock list with search and filters; stock summary (pieces + net weight by metal/purity)

\- Add 1 photo per item (plain upload for now, compress to WebP)

\- Do NOT do barcode labels yet

```

✅ Test: add 5 real items from your shop, search, filter, edit.



\---



\### Step 4 — Tag labels + barcode scan  (Sonnet)

```

Read docs/REQUIREMENTS.md and CLAUDE.md. We are doing ONLY Step 4 from docs/BUILD-STEPS.md.



Build:

\- Print tag label (50x25 mm, browser print) with barcode (jsbarcode), tag no, net wt, purity, shop short name. Print single or multiple selected items.

\- Barcode scanning with phone camera (@zxing/browser) on the Stock page to open an item

\- Make label size configurable in Settings

```

✅ Test: print a label on your printer, scan it with phone.



\---



\### Step 5 — Customers  (Sonnet)

```

Read docs/REQUIREMENTS.md and CLAUDE.md. We are doing ONLY Step 5 from docs/BUILD-STEPS.md.



Build section 5.5 Customers:

\- customers table, add/edit, search by phone/name

\- Customer profile page (purchase history and outstanding will be filled in later steps — leave placeholders)

\- This month's birthdays/anniversaries list with WhatsApp wa.me greeting link

```

✅ Test: add customers, search by phone, open WhatsApp link.



\---



\### Step 6 — Price + GST calculations  🧠 (Opus)

```

Read docs/REQUIREMENTS.md and CLAUDE.md. We are doing ONLY Step 6 from docs/BUILD-STEPS.md.



Build ONLY the calculation library in /lib/calc (no UI):

\- pricing.ts: metal value, making (per\_gram / percent / fixed), stone, other, line total

\- gst.ts: CGST+SGST vs IGST by customer state, configurable GST %, round off

\- oldgold.ts: old gold value with less % (melting loss)

\- amount-in-words in Indian format (lakh/crore)

\- All money in integer paise, weights 3 decimals

\- Vitest unit tests covering normal and edge cases



Before coding, ask me how my shop calculates making charges, discounts and old gold, so the logic matches my shop.

```

✅ Test: `npm test` all green. Check 2–3 real bills from your shop match the calculation.



\---



\### Step 7 — Billing screen  🧠 (Opus)

```

Read docs/REQUIREMENTS.md and CLAUDE.md. We are doing ONLY Step 7 from docs/BUILD-STEPS.md.



Build section 5.4 Billing using the existing /lib/calc functions:

\- invoices, invoice\_lines, old\_gold\_entries, payments tables

\- New bill screen: pick/create customer, add items by tag no or barcode scan, manual line, discount, old gold exchange, split payments, balance due

\- Tax invoice and Estimate (separate number series, PREFIX/2026-27/0001, resets each April). Convert estimate to invoice.

\- Save bill → items marked sold. Owner can cancel → items back in stock. Write to audit\_log.

\- Bills list with search by number/customer/date

\- Mobile-friendly, fast to use

Do NOT do PDF yet.

```

✅ Test: make 3 bills (one with old gold, one estimate→invoice, one cancelled).



\---



\### Step 8 — Invoice PDF + WhatsApp share  (Sonnet)

```

Read docs/REQUIREMENTS.md and CLAUDE.md. We are doing ONLY Step 8 from docs/BUILD-STEPS.md.



Build:

\- A4 invoice PDF and 80mm thermal receipt layout (logo, GSTIN, HUID per line, CGST/SGST/IGST, amount in words, terms)

\- Buttons: Print, Download PDF, Share (Web Share API), WhatsApp (wa.me with bill summary text)

\- Customer profile now shows purchase history and outstanding balance

```

✅ Test: print a bill, share on WhatsApp from phone.



\---



\### Step 9 — Dashboard + basic reports + deploy  (Sonnet)

```

Read docs/REQUIREMENTS.md and CLAUDE.md. We are doing ONLY Step 9 from docs/BUILD-STEPS.md.



Build:

\- Dashboard (section 5.1, without Girvi for now): today's sales, bills count, cash vs UPI, items sold, low stock

\- Sales register + GST summary report with CSV/Excel export

\- Make the app an installable PWA

\- Guide me step by step to deploy on Vercel (free) with my Supabase keys

```

✅ Test: open the live Vercel link on your phone, install it, make a bill.



🎉 \*\*Phase 1 done — you can start using it in the shop (run it side by side with your old system for 1–2 weeks first).\*\*



\---



\## PHASE 2 — AI Photo Studio + Catalogue



\### Step 10 — Photo editor + background removal  🧠 (Opus)

```

Read docs/REQUIREMENTS.md and CLAUDE.md. We are doing ONLY Step 10 from docs/BUILD-STEPS.md.



Build section 6.1 steps 1–3 and 5–7 on the Photos page:

\- Capture/upload, crop, rotate, brightness/contrast/sharpen

\- Background removal in the browser with @imgly/background-removal (show progress; cache model)

\- Logo watermark, optional text overlay

\- Export sizes 1080x1080, 1080x1350, 2000x2000 white

\- Save original + processed (WebP) to Supabase Storage, link to item

```

✅ Test: take a phone photo of a ring, remove background, save to the item.



\---



\### Step 11 — Background templates + batch mode  (Sonnet)

```

Read docs/REQUIREMENTS.md and CLAUDE.md. We are doing ONLY Step 11 from docs/BUILD-STEPS.md.



Build:

\- Background templates (white, grey gradient, black velvet, maroon velvet, beige silk, marble) in /public/backgrounds — generate simple ones with Canvas/CSS if no images are available

\- Auto centre, scale, padding, soft shadow

\- Batch mode: select multiple photos, apply same template, save all

```

✅ Test: process 10 photos in one go.



\---



\### Step 12 — Catalogue sharing  (Sonnet)

```

Read docs/REQUIREMENTS.md and CLAUDE.md. We are doing ONLY Step 12 from docs/BUILD-STEPS.md.



Build section 6.2:

\- Create catalogue from selected/filtered items

\- Public page /c/\[slug] (no login), shows only in\_stock items, price optional, "Enquire on WhatsApp" per item, optional expiry

\- PDF catalogue (grid, shop branding)

\- Share via wa.me / Web Share

```

✅ Test: send a catalogue link to your own WhatsApp, open it on another phone.



\---



\## PHASE 3 — Girvi, reports, extras



\### Step 13 — Girvi calculations  🧠 (Opus)

```

Read docs/REQUIREMENTS.md and CLAUDE.md. We are doing ONLY Step 13 from docs/BUILD-STEPS.md.



Build /lib/calc/girvi.ts with Vitest tests (no UI yet): interest due, part payments, closing amount.

Before coding, ask me exactly how my shop calculates Girvi interest (monthly %, part month rule, interest on interest or not, how part payments are adjusted).

```



\### Step 14 — Girvi module  (Sonnet)

```

Read docs/REQUIREMENTS.md and CLAUDE.md. We are doing ONLY Step 14 from docs/BUILD-STEPS.md.



Build section 5.6 Girvi UI using /lib/calc/girvi.ts: new loan with pledged items + photos, loan screen with interest due today, part payments, close/auction, printable Girvi slip, overdue list, Girvi on Dashboard and customer profile.

```



\### Step 15 — Full reports + backup  (Sonnet)

```

Read docs/REQUIREMENTS.md and CLAUDE.md. We are doing ONLY Step 15 from docs/BUILD-STEPS.md.



Build remaining reports in section 5.7 (stock valuation, item-wise profit, Girvi register, cash book with expenses, customer outstanding) with Excel export, plus section 5.9 backup export.

```



\### Step 16 — Staff users + polish  (Sonnet)

```

Read docs/REQUIREMENTS.md and CLAUDE.md. We are doing ONLY Step 16 from docs/BUILD-STEPS.md.



Build: invite staff users, enforce owner/staff permissions everywhere (section 3), audit log viewer for owner, Hindi labels toggle, fix any UI issues on small phones.

```



\### Step 17 — (Optional) Gen-AI model photos  🧠 (Opus)

```

Read docs/REQUIREMENTS.md and CLAUDE.md. We are doing ONLY Step 17 from docs/BUILD-STEPS.md.



Build section 6.3 behind ENABLE\_GEN\_AI flag using the Gemini API free tier. Side-by-side compare with original, mandatory "design looks accurate" checkbox, daily limit counter.

```



\---



\## Progress checklist



\- \[ ] 0. Setup

\- \[ ] 1. Project setup + login

\- \[ ] 2. Settings + daily rates

\- \[ ] 3. Stock

\- \[ ] 4. Labels + barcode

\- \[ ] 5. Customers

\- \[ ] 6. Price + GST calc 🧠

\- \[ ] 7. Billing 🧠

\- \[ ] 8. Invoice PDF + WhatsApp

\- \[ ] 9. Dashboard + reports + deploy

\- \[ ] 10. Photo editor + bg removal 🧠

\- \[ ] 11. Templates + batch

\- \[ ] 12. Catalogue sharing

\- \[ ] 13. Girvi calc 🧠

\- \[ ] 14. Girvi module

\- \[ ] 15. Reports + backup

\- \[ ] 16. Staff + polish

\- \[ ] 17. Gen-AI photos (optional) 🧠

