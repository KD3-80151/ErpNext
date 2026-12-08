# CLAUDE.md — Project rules

Jewellery shop ERP + AI catalogue photos for a single shop in India.
Full spec: `docs/REQUIREMENTS.md`. Step plan: `docs/BUILD-STEPS.md`.

## How we work
- Build ONLY the step I ask for. Do not start the next step or add extra features.
- If something in the spec is unclear or depends on how my shop works, ask me before coding.
- Keep changes small. At the end of each step, give me: what was built, how to test it (click by click), and any env vars or manual setup I need.
- I am not an expert developer — explain commands simply.

## Tech (free tier only)
- Next.js 15 App Router + TypeScript, Tailwind, shadcn/ui
- Supabase (Postgres, Auth, Storage) with RLS; Drizzle ORM
- Hosting: Vercel Hobby
- No paid APIs. External services go behind interfaces in `/lib/services`.

## Code rules
- Money = integer paise. Weights = numeric(10,3) grams. Display with `en-IN` format (₹, lakh grouping), dates DD-MM-YYYY, IST.
- All business calculations live in `/lib/calc` as pure functions with Vitest tests. UI must use these, never re-implement math.
- Validate every form and API input with Zod.
- Every table has `shop_id`; RLS on every table.
- Mobile-first UI.
- Migrations in `/supabase/migrations`; never edit an old migration, add a new one.
- Run `npm run lint`, `npm test` and `npm run build` before saying a step is done.
- Never commit `.env.local` or keys.