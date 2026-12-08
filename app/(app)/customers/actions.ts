"use server";

import { and, eq, ne, sql } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { db } from "@/db";
import { customers } from "@/db/schema";
import { getSession } from "@/lib/auth";
import { todayIST } from "@/lib/date";
import { INDIA_STATES } from "@/lib/india-states";
import { normalizePhone } from "@/lib/phone";
import { isUuid } from "@/lib/stock";

export type CustomerState = { error: string } | undefined;

const text = (max: number) =>
  z
    .string()
    .trim()
    .max(max, `Text is too long (max ${max})`)
    .transform((v) => v || null);

const pastDate = (label: string) =>
  z
    .string()
    .refine(
      (v) => v === "" || (/^\d{4}-\d{2}-\d{2}$/.test(v) && v >= "1900-01-01" && v <= todayIST()),
      `${label} is not a valid past date`,
    )
    .transform((v) => v || null);

const schema = z.object({
  name: z.string().trim().min(1, "Name is required").max(100, "Name is too long"),
  address: text(300),
  state: z
    .string()
    .refine((v) => v === "" || (INDIA_STATES as readonly string[]).includes(v), "Choose a state from the list")
    .transform((v) => v || null),
  pan: z
    .string()
    .trim()
    .toUpperCase()
    .regex(/^([A-Z]{5}[0-9]{4}[A-Z])?$/, "PAN is not valid (e.g. ABCDE1234F)")
    .transform((v) => v || null),
  aadhaarLast4: z
    .string()
    .trim()
    .regex(/^([0-9]{4})?$/, "Enter only the last 4 digits of Aadhaar")
    .transform((v) => v || null),
  dob: pastDate("Birthday"),
  anniversary: pastDate("Anniversary"),
  notes: text(500),
});

export async function saveCustomer(
  customerId: string | null,
  _prev: CustomerState,
  formData: FormData,
): Promise<CustomerState> {
  const { profile } = await getSession();
  if (!profile) return { error: "Your account is not linked to a shop." };
  const shopId = profile.shopId;
  if (customerId && !isUuid(customerId)) return { error: "Customer not found." };

  const field = (name: string) => String(formData.get(name) ?? "");
  const parsed = schema.safeParse({
    name: field("name"),
    address: field("address"),
    state: field("state"),
    pan: field("pan"),
    aadhaarLast4: field("aadhaarLast4"),
    dob: field("dob"),
    anniversary: field("anniversary"),
    notes: field("notes"),
  });
  if (!parsed.success) return { error: parsed.error.issues[0].message };

  const phone = normalizePhone(field("phone"));
  if (!phone) return { error: "Enter a valid 10-digit mobile number." };

  // Family members may share a phone, so only the same name + phone counts as a duplicate.
  const [duplicate] = await db
    .select({ id: customers.id })
    .from(customers)
    .where(
      and(
        eq(customers.shopId, shopId),
        eq(customers.phone, phone),
        sql`lower(${customers.name}) = lower(${parsed.data.name})`,
        customerId ? ne(customers.id, customerId) : undefined,
      ),
    )
    .limit(1);
  if (duplicate) return { error: "A customer with this name and phone number already exists." };

  const values = { ...parsed.data, phone };
  let id = customerId;
  if (customerId) {
    const [row] = await db
      .update(customers)
      .set({ ...values, updatedAt: new Date() })
      .where(and(eq(customers.id, customerId), eq(customers.shopId, shopId)))
      .returning({ id: customers.id });
    if (!row) return { error: "Customer not found." };
  } else {
    const [row] = await db
      .insert(customers)
      .values({ ...values, shopId })
      .returning({ id: customers.id });
    id = row.id;
  }

  revalidatePath("/customers");
  redirect(`/customers/${id}`);
}
