import "server-only";
import { and, asc, count, eq, ilike, like, or, sql } from "drizzle-orm";
import { db } from "@/db";
import { customers } from "@/db/schema";
import { isUuid } from "@/lib/stock";

export const CUSTOMERS_PAGE_SIZE = 50;

export async function listCustomers(shopId: string, query: string | undefined, page: number) {
  const q = query?.trim();
  let match;
  if (q) {
    const pattern = `%${q.replace(/[\\%_]/g, "\\$&")}%`;
    let digits = q.replace(/\D/g, "");
    if (digits.length > 10) digits = digits.slice(-10); // typed with +91
    // Search the phone only when the query looks like a number.
    const phoneLike = digits && /^[\d\s+\-]+$/.test(q) ? like(customers.phone, `%${digits}%`) : undefined;
    match = or(ilike(customers.name, pattern), phoneLike);
  }
  const where = and(eq(customers.shopId, shopId), match);

  const [rows, [{ total }]] = await Promise.all([
    db
      .select()
      .from(customers)
      .where(where)
      .orderBy(asc(customers.name), asc(customers.id))
      .limit(CUSTOMERS_PAGE_SIZE)
      .offset((page - 1) * CUSTOMERS_PAGE_SIZE),
    db.select({ total: count() }).from(customers).where(where),
  ]);
  return { rows, total };
}

export async function getCustomer(shopId: string, id: string) {
  if (!isUuid(id)) return null;
  const [row] = await db
    .select()
    .from(customers)
    .where(and(eq(customers.shopId, shopId), eq(customers.id, id)))
    .limit(1);
  return row ?? null;
}

export type Celebration = { id: string; name: string; phone: string; kind: "birthday" | "anniversary"; date: string };

/** Birthdays and anniversaries falling in the month of `today` ("YYYY-MM-DD"), by day of month. */
export async function celebrationsThisMonth(shopId: string, today: string): Promise<Celebration[]> {
  const month = Number(today.slice(5, 7));
  const rows = await db
    .select()
    .from(customers)
    .where(
      and(
        eq(customers.shopId, shopId),
        or(
          sql`extract(month from ${customers.dob}) = ${month}`,
          sql`extract(month from ${customers.anniversary}) = ${month}`,
        ),
      ),
    );

  const list: Celebration[] = [];
  for (const c of rows) {
    const base = { id: c.id, name: c.name, phone: c.phone };
    if (c.dob && Number(c.dob.slice(5, 7)) === month) list.push({ ...base, kind: "birthday", date: c.dob });
    if (c.anniversary && Number(c.anniversary.slice(5, 7)) === month) {
      list.push({ ...base, kind: "anniversary", date: c.anniversary });
    }
  }
  return list.sort((a, b) => a.date.slice(8).localeCompare(b.date.slice(8)) || a.name.localeCompare(b.name));
}
