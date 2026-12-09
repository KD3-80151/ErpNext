"use server";

import { eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { db } from "@/db";
import { leads } from "@/db/schema";
import { getSession } from "@/lib/auth";
import { isUuid } from "@/lib/stock";

export async function setLeadStatus(id: string, status: "new" | "contacted" | "closed"): Promise<void> {
  const { profile } = await getSession();
  if (!profile || profile.role !== "owner" || !isUuid(id) || !["new", "contacted", "closed"].includes(status)) return;
  await db.update(leads).set({ status }).where(eq(leads.id, id));
  revalidatePath("/enquiries");
}
