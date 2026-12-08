import "server-only";
import { cache } from "react";
import { eq } from "drizzle-orm";
import { redirect } from "next/navigation";
import { db } from "@/db";
import { profiles, shops } from "@/db/schema";
import { createClient } from "@/lib/supabase/server";

/** Logged-in user + their profile and shop. Redirects to /login if not logged in. */
export const getSession = cache(async () => {
  const supabase = await createClient();
  // Verifies the signed login token locally (no network call), so pages load faster.
  const { data } = await supabase.auth.getClaims();
  const claims = data?.claims;
  if (!claims?.sub) redirect("/login");
  const user = { id: claims.sub, email: claims.email ?? null };

  const [row] = await db
    .select({ profile: profiles, shop: shops })
    .from(profiles)
    .innerJoin(shops, eq(shops.id, profiles.shopId))
    .where(eq(profiles.id, user.id))
    .limit(1);

  return { user, profile: row?.profile ?? null, shop: row?.shop ?? null };
});
