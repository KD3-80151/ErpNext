# Put the app online (Vercel, free)

After this, the app works from any phone, anywhere, at an address like `https://your-shop.vercel.app`.
You need: your GitHub account (the code is already there) and your Supabase keys (the same ones as in `.env.local`).

## 1. Push the latest code to GitHub
```bash
cd ~/Desktop/ErpNext
git add .
git commit -m "Phase 1 done"
git push
```

## 2. Create the Vercel project
1. Go to https://vercel.com and choose **Sign up → Continue with GitHub** (the Hobby plan is free).
2. Click **Add New… → Project**. Find **ErpNext** and click **Import**.
   - If you don't see it, click **Adjust GitHub App Permissions** and allow Vercel to see the ErpNext repository.
3. Framework: Vercel finds **Next.js** by itself. Leave the build settings as they are.
4. Open **Environment Variables** and add these four. Copy each value from your `.env.local`:

   | Name | Value |
   |---|---|
   | `NEXT_PUBLIC_SUPABASE_URL` | `https://pwfewzltetyfqotafked.supabase.co` |
   | `NEXT_PUBLIC_SUPABASE_ANON_KEY` | the anon key |
   | `SUPABASE_SERVICE_ROLE_KEY` | the service role key |
   | `DATABASE_URL` | the **Transaction pooler** address (port **6543**) with your password |

5. Click **Deploy** and wait about 2 minutes. You get an address like `https://erp-next-xyz.vercel.app`.

## 3. Keep the server close to the database
Your Supabase database is in **Tokyo**. The file `vercel.json` already tells Vercel to run the app in Tokyo (`hnd1`),
so pages stay fast. Check it in Vercel: **Project → Settings → Functions → Function Region** should show *Tokyo*.
If you later move Supabase to **Mumbai**, change `hnd1` to `bom1` in `vercel.json`.

## 4. Tell Supabase about the new address
Supabase Dashboard → **Authentication → URL Configuration**:
- **Site URL**: your Vercel address, e.g. `https://erp-next-xyz.vercel.app`
- **Redirect URLs**: add `https://erp-next-xyz.vercel.app/auth/callback`

## 5. Install it on your phone
1. Open the Vercel address in **Chrome** (Android) or **Safari** (iPhone) and log in.
2. Android: menu **⋮ → Add to Home screen / Install app**. iPhone: **Share → Add to Home Screen**.
3. It now opens like a normal app, with its own icon.

## 6. Test it
Make one bill on the phone, open it, tap **Share PDF**, and send it to your own WhatsApp.

## Updating later
Every `git push` to GitHub makes Vercel publish the new version within about 2 minutes.
If you add a database change (a new file in `db/migrations`), run `npm run db:migrate` on your laptop first.

## Good to know
- Free plan limits are far above what one shop needs.
- Keys live only in Vercel's settings and your `.env.local`. Never put them in GitHub.
