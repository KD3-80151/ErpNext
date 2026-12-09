"use server";

import { and, eq, sql } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { db } from "@/db";
import { auditLog, profiles } from "@/db/schema";
import { getSession } from "@/lib/auth";
import { isUuid } from "@/lib/stock";
import { adminClient } from "@/lib/supabase/admin";

const password = z
  .string()
  .min(8, "Password must be at least 8 characters")
  .max(72, "Password is too long")
  .refine((p) => /[A-Za-z]/.test(p) && /\d/.test(p), "Use letters and numbers in the password");

const addSchema = z.object({
  name: z.string().trim().min(1, "Enter the staff member's name").max(60),
  email: z.email("Enter a valid email").transform((v) => v.trim().toLowerCase()),
  password,
});

async function ownerOnly() {
  const { user, profile } = await getSession();
  if (!profile) return { error: "Your account is not linked to a shop." } as const;
  if (profile.role !== "owner") return { error: "Only the owner can manage staff." } as const;
  return { user, profile } as const;
}

/** Owner creates a staff login (no email is sent) and tells them the starting password. */
export async function addStaff(input: z.input<typeof addSchema>): Promise<{ error: string } | { ok: true }> {
  const who = await ownerOnly();
  if ("error" in who) return { error: who.error! };
  const parsed = addSchema.safeParse(input);
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const { name, email, password: pw } = parsed.data;

  const admin = adminClient();
  const { data, error } = await admin.auth.admin.createUser({ email, password: pw, email_confirm: true, user_metadata: { full_name: name } });
  if (error || !data.user) {
    return { error: /already/i.test(error?.message ?? "") ? "A login with this email already exists." : `Could not create the login: ${error?.message}` };
  }
  try {
    await db.insert(profiles).values({ id: data.user.id, shopId: who.profile.shopId, fullName: name, role: "staff" });
    await db.insert(auditLog).values({
      shopId: who.profile.shopId,
      userId: who.user.id,
      action: "create",
      entity: "staff",
      entityId: data.user.id,
      data: { name, email },
    });
  } catch (err) {
    await admin.auth.admin.deleteUser(data.user.id); // do not leave a login without a shop
    console.error("addStaff", err);
    return { error: "Could not add the staff member. Please try again." };
  }
  revalidatePath("/settings");
  return { ok: true };
}

/** Removes a staff member's login. Their bills stay, shown without a name. */
export async function removeStaff(id: string): Promise<{ error: string } | { ok: true }> {
  const who = await ownerOnly();
  if ("error" in who) return { error: who.error! };
  if (!isUuid(id) || id === who.user.id) return { error: "You cannot remove yourself." };
  const [p] = await db
    .select()
    .from(profiles)
    .where(and(eq(profiles.id, id), eq(profiles.shopId, who.profile.shopId), eq(profiles.role, "staff")));
  if (!p) return { error: "Staff member not found." };
  const { error } = await adminClient().auth.admin.deleteUser(id);
  if (error) return { error: `Could not remove: ${error.message}` };
  await db.insert(auditLog).values({ shopId: who.profile.shopId, userId: who.user.id, action: "delete", entity: "staff", entityId: id, data: { name: p.fullName } });
  revalidatePath("/settings");
  return { ok: true };
}

/** Owner sets a new password for a staff member who forgot theirs. */
export async function resetStaffPassword(id: string, newPassword: string): Promise<{ error: string } | { ok: true }> {
  const who = await ownerOnly();
  if ("error" in who) return { error: who.error! };
  const pw = password.safeParse(newPassword);
  if (!pw.success) return { error: pw.error.issues[0].message };
  const [p] = await db
    .select({ id: profiles.id, name: profiles.fullName })
    .from(profiles)
    .where(and(eq(profiles.id, id), eq(profiles.shopId, who.profile.shopId), eq(profiles.role, "staff")));
  if (!p) return { error: "Staff member not found." };
  const { error } = await adminClient().auth.admin.updateUserById(id, { password: pw.data });
  if (error) return { error: `Could not change the password: ${error.message}` };
  await db.insert(auditLog).values({ shopId: who.profile.shopId, userId: who.user.id, action: "reset_password", entity: "staff", entityId: id, data: { name: p.name } });
  return { ok: true };
}

/** Staff list with login emails, for the owner. */
export async function staffList() {
  const who = await ownerOnly();
  if ("error" in who) return [];
  const rows = await db.execute<{ id: string; full_name: string | null; role: string; email: string | null; last_sign_in_at: string | null }>(
    sql`select p.id, p.full_name, p.role, u.email, u.last_sign_in_at from public.profiles p join auth.users u on u.id = p.id
        where p.shop_id = ${who.profile.shopId} order by p.role, p.created_at`,
  );
  return rows.rows;
}
