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
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const [row] = await db
    .select({ profile: profiles, shop: shops })
    .from(profiles)
    .innerJoin(shops, eq(shops.id, profiles.shopId))
    .where(eq(profiles.id, user.id))
    .limit(1);

  return { user, profile: row?.profile ?? null, shop: row?.shop ?? null };
});
