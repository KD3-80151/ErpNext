"use server";

import { and, eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { db } from "@/db";
import { auditLog, expenses } from "@/db/schema";
import { getSession } from "@/lib/auth";
import { todayIST } from "@/lib/date";
import { rupeesToPaise } from "@/lib/money";
import { EXPENSE_CATEGORIES } from "@/lib/reports-extra";
import { isUuid } from "@/lib/stock";

const schema = z.object({
  date: z.string().refine((v) => /^\d{4}-\d{2}-\d{2}$/.test(v) && v <= todayIST() && v >= "2000-01-01", "Choose a date up to today"),
  category: z.enum(EXPENSE_CATEGORIES, "Choose a category"),
  amount: z.string().max(20),
  mode: z.enum(["cash", "upi", "card", "bank"]),
  note: z.string().trim().max(200, "Note is too long"),
});

export async function addExpense(input: z.input<typeof schema>): Promise<{ error: string } | { ok: true }> {
  const { user, profile } = await getSession();
  if (!profile) return { error: "Your account is not linked to a shop." };
  if (profile.role !== "owner") return { error: "Only the owner can add expenses." };
  const parsed = schema.safeParse(input);
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const amountPaise = rupeesToPaise(parsed.data.amount.trim());
  if (!amountPaise || amountPaise <= 0) return { error: "Enter the amount, like 1500 or 1500.50." };

  const [row] = await db
    .insert(expenses)
    .values({ shopId: profile.shopId, ...parsed.data, note: parsed.data.note || null, amountPaise, createdBy: user.id })
    .returning({ id: expenses.id });
  await db.insert(auditLog).values({
    shopId: profile.shopId,
    userId: user.id,
    action: "create",
    entity: "expense",
    entityId: row.id,
    data: { ...parsed.data, amountPaise },
  });
  revalidatePath("/reports");
  return { ok: true };
}

export async function deleteExpense(id: string): Promise<{ error: string } | { ok: true }> {
  const { user, profile } = await getSession();
  if (!profile) return { error: "Your account is not linked to a shop." };
  if (profile.role !== "owner") return { error: "Only the owner can delete expenses." };
  if (!isUuid(id)) return { error: "Not found." };
  const [gone] = await db
    .delete(expenses)
    .where(and(eq(expenses.id, id), eq(expenses.shopId, profile.shopId)))
    .returning();
  if (gone) {
    await db.insert(auditLog).values({
      shopId: profile.shopId,
      userId: user.id,
      action: "delete",
      entity: "expense",
      entityId: id,
      data: { date: gone.date, category: gone.category, amountPaise: gone.amountPaise },
    });
  }
  revalidatePath("/reports");
  return { ok: true };
}
