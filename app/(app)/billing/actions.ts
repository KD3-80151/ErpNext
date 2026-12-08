"use server";

import { and, eq, inArray, ne, sql } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { db } from "@/db";
import {
  auditLog,
  customers,
  invoiceCounters,
  invoiceLines,
  invoices,
  items,
  oldGoldEntries,
  payments,
} from "@/db/schema";
import { getSession } from "@/lib/auth";
import { billNumber, DEFAULT_HSN, ESTIMATE_PREFIX, financialYear } from "@/lib/billing-config";
import { searchBillableItems, getItemsByIds, toBillItemOption } from "@/lib/billing";
import { computeBill } from "@/lib/calc/bill";
import { isInterState } from "@/lib/calc/gst";
import type { LineInput } from "@/lib/calc/pricing";
import { todayIST } from "@/lib/date";
import { INDIA_STATES } from "@/lib/india-states";
import { rupeesToPaise } from "@/lib/money";
import { normalizePhone } from "@/lib/phone";
import { isUuid } from "@/lib/stock";
import { isValidPurity, rateUnitMg } from "@/lib/purity";
import { gramsToMg, mgToGrams } from "@/lib/weight";
import type { BillCustomer, BillItemOption, BillPayload } from "./types";

// ---------- Lookups used while making a bill

export async function searchItemsForBill(query: string): Promise<BillItemOption[]> {
  const { profile } = await getSession();
  if (!profile) return [];
  return searchBillableItems(profile.shopId, String(query).slice(0, 50));
}

export async function searchCustomersForBill(query: string): Promise<BillCustomer[]> {
  const { profile } = await getSession();
  if (!profile) return [];
  const q = String(query).trim().slice(0, 50);
  if (!q) return [];
  const like = `%${q.replace(/[\\%_]/g, "\\$&")}%`;
  const digits = q.replace(/\D/g, "").slice(-10);
  const byPhone = digits.length >= 3 && /^[\d\s+\-]+$/.test(q);
  return db
    .select({ id: customers.id, name: customers.name, phone: customers.phone, state: customers.state })
    .from(customers)
    .where(
      and(
        eq(customers.shopId, profile.shopId),
        byPhone ? sql`${customers.phone} like ${`%${digits}%`}` : sql`${customers.name} ilike ${like}`,
      ),
    )
    .orderBy(customers.name)
    .limit(8);
}

const quickCustomerSchema = z.object({
  name: z.string().trim().min(1, "Enter the customer's name").max(100, "Name is too long"),
  phone: z.string(),
  state: z
    .string()
    .refine((v) => v === "" || (INDIA_STATES as readonly string[]).includes(v), "Choose a state from the list")
    .transform((v) => v || null),
});

/** Add a customer from the billing screen (name, mobile, state). Returns the existing one if already saved. */
export async function quickAddCustomer(input: {
  name: string;
  phone: string;
  state: string;
}): Promise<{ error: string } | { customer: BillCustomer }> {
  const { profile } = await getSession();
  if (!profile) return { error: "Your account is not linked to a shop." };
  const parsed = quickCustomerSchema.safeParse(input);
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const phone = normalizePhone(parsed.data.phone);
  if (!phone) return { error: "Enter a valid 10-digit mobile number." };

  const cols = { id: customers.id, name: customers.name, phone: customers.phone, state: customers.state };
  const [existing] = await db
    .select(cols)
    .from(customers)
    .where(
      and(
        eq(customers.shopId, profile.shopId),
        eq(customers.phone, phone),
        sql`lower(${customers.name}) = lower(${parsed.data.name})`,
      ),
    )
    .limit(1);
  if (existing) return { customer: existing };

  const [row] = await db
    .insert(customers)
    .values({ shopId: profile.shopId, name: parsed.data.name, phone, state: parsed.data.state })
    .returning(cols);
  revalidatePath("/customers");
  return { customer: row };
}

// ---------- Save a bill

class BillError extends Error {}
const fail = (message: string): never => {
  throw new BillError(message);
};

// Single amounts are 32-bit integers of paise in the database: max about ₹2.1 crore each.
const MAX_INT = 2_147_483_647;

/** Typed rupees → paise. Empty → 0 unless required. */
function money(v: string, label: string, required = false): number {
  const s = v.trim();
  if (!s) return required ? fail(`Enter ${label}.`) : 0;
  const p = rupeesToPaise(s);
  if (p === null || p > MAX_INT) fail(`${label[0].toUpperCase()}${label.slice(1)} is not valid (use numbers like 1500 or 1500.50).`);
  return p!;
}

/** Typed percent → basis points ("12.5" → 1250), max 100%. */
function percent(v: string, label: string): number {
  const s = v.trim();
  if (!s) return 0;
  const bp = rupeesToPaise(s); // same 2-decimal format
  if (bp === null || bp > 10000) fail(`${label} must be a percent between 0 and 100.`);
  return bp!;
}

function grams(v: string, label: string): number {
  const mg = gramsToMg(v.trim());
  if (mg === null || mg <= 0) fail(`Enter ${label} in grams (up to 3 decimals).`);
  return mg!;
}

const metal = z.enum(["gold", "silver"]);
const str = (max: number) => z.string().max(max);

const payloadSchema = z.object({
  type: z.enum(["tax_invoice", "estimate"]),
  customerId: z.string().refine(isUuid).nullable(),
  discountMode: z.enum(["before_gst", "after_gst"]),
  discount: str(20),
  lines: z
    .array(
      z.object({
        itemId: z.string().refine(isUuid).nullable(),
        description: str(120),
        metal,
        purity: str(5),
        grossWt: str(20),
        netWt: str(20),
        rate: str(20),
        makingType: z.enum(["per_gram", "percent", "fixed"]),
        makingValue: str(20),
        stone: str(20),
        other: str(20),
      }),
    )
    .min(1, "Add at least one item.")
    .max(60, "Too many lines on one bill."),
  oldGold: z
    .array(
      z.object({
        description: str(120),
        metal,
        purity: str(5),
        grossWt: str(20),
        lessPct: str(10),
        rate: str(20),
      }),
    )
    .max(20),
  payments: z
    .array(z.object({ mode: z.enum(["cash", "upi", "card", "bank"]), amount: str(20), reference: str(60) }))
    .max(8),
  notes: str(500),
  estimateId: z.string().refine(isUuid).nullable(),
});

type Purity = string;
const checkPurity = (m: "gold" | "silver", p: string): Purity =>
  isValidPurity(m, p) ? p : fail(`Choose a purity for ${m}.`);

export async function saveBill(raw: BillPayload): Promise<{ error: string } | { id: string; invoiceNo: string }> {
  const { user, profile, shop } = await getSession();
  if (!profile || !shop) return { error: "Your account is not linked to a shop." };
  const shopId = profile.shopId;

  const parsed = payloadSchema.safeParse(raw);
  if (!parsed.success) return { error: parsed.error.issues[0].message || "Something on the bill is not valid." };
  const p = parsed.data;
  const isEstimate = p.type === "estimate";

  try {
    // Customer (optional for a fully paid bill).
    let customer: BillCustomer | null = null;
    if (p.customerId) {
      [customer] = await db
        .select({ id: customers.id, name: customers.name, phone: customers.phone, state: customers.state })
        .from(customers)
        .where(and(eq(customers.shopId, shopId), eq(customers.id, p.customerId)))
        .limit(1);
      if (!customer) fail("Customer not found. Choose the customer again.");
    }

    // Stock items: weights, metal and purity always come from stock, not from the screen.
    const itemIds = p.lines.map((l) => l.itemId).filter((v): v is string => Boolean(v));
    if (new Set(itemIds).size !== itemIds.length) fail("The same item is on the bill twice.");
    const stock = new Map((await getItemsByIds(shopId, itemIds)).map((r) => [r.item.id, r]));

    const lines = p.lines.map((l, i) => {
      const n = `Line ${i + 1}`;
      let row: {
        itemId: string | null;
        tagNo: string | null;
        description: string;
        metal: "gold" | "silver";
        purity: Purity;
        huid: string | null;
        grossMg: number;
        netMg: number;
      };
      if (l.itemId) {
        const s = stock.get(l.itemId) ?? fail(`${n}: item not found.`);
        if (s.item.status === "sold") fail(`${s.item.tagNo} is already sold.`);
        const opt = toBillItemOption(s);
        row = {
          itemId: s.item.id,
          tagNo: s.item.tagNo,
          description: l.description.trim() || opt.description,
          metal: opt.metal,
          purity: s.item.purity,
          huid: s.item.huid,
          grossMg: gramsToMg(s.item.grossWt)!,
          netMg: gramsToMg(s.item.netWt)!,
        };
      } else {
        const netMg = grams(l.netWt, `${n} net weight`);
        const grossMg = l.grossWt.trim() ? grams(l.grossWt, `${n} gross weight`) : netMg;
        if (grossMg < netMg) fail(`${n}: gross weight cannot be less than net weight.`);
        row = {
          itemId: null,
          tagNo: null,
          description: l.description.trim() || fail(`${n}: enter a description.`),
          metal: l.metal,
          purity: checkPurity(l.metal, l.purity),
          huid: null,
          grossMg,
          netMg,
        };
      }
      const makingValue =
        l.makingType === "percent" ? percent(l.makingValue, `${n} making`) : money(l.makingValue, `${n} making charge`);
      const calc: LineInput = {
        netWtMg: row.netMg,
        ratePerGramPaise: money(l.rate, `the rate for line ${i + 1}`, true),
        rateUnitMg: rateUnitMg(row.metal),
        makingType: l.makingType,
        makingValue,
        stonePaise: money(l.stone, `${n} stone charges`),
        otherPaise: money(l.other, `${n} other charges`),
      };
      if (calc.ratePerGramPaise === 0) fail(`Enter the rate for line ${i + 1}.`);
      return { row, calc };
    });

    const oldGold = p.oldGold.map((o, i) => {
      const n = `Old gold ${i + 1}`;
      return {
        description: o.description.trim() || null,
        metal: o.metal,
        purity: checkPurity(o.metal, o.purity),
        calc: {
          grossWtMg: grams(o.grossWt, `${n} weight`),
          lessBp: percent(o.lessPct, `${n} less %`),
          ratePerGramPaise: money(o.rate, `the buying rate for old gold ${i + 1}`, true),
          rateUnitMg: rateUnitMg(o.metal),
        },
      };
    });

    const gstBp = isEstimate ? 0 : (rupeesToPaise(shop.gstPercent) ?? 300);
    const interState = !isEstimate && isInterState(shop.state, customer?.state);
    const totals = computeBill({
      type: p.type,
      lines: lines.map((l) => l.calc),
      discountMode: p.discountMode,
      discountPaise: money(p.discount, "the discount"),
      oldGold: oldGold.map((o) => o.calc),
      gstBp,
      interState,
    });
    if (totals.error) fail(totals.error);
    for (const l of totals.lines) if (l.lineTotalPaise > MAX_INT) fail("One line is too large for a single bill line.");

    // Payments (none on an estimate).
    const pays = isEstimate
      ? []
      : p.payments
          .map((pay) => ({ ...pay, amountPaise: money(pay.amount, `the ${pay.mode} amount`) }))
          .filter((pay) => pay.amountPaise > 0);
    const paidPaise = pays.reduce((s, x) => s + x.amountPaise, 0);
    const totalPaise = totals.payablePaise;
    if (paidPaise > totalPaise) fail("Payments are more than the bill amount.");
    const balancePaise = isEstimate ? totalPaise : totalPaise - paidPaise;
    if (!isEstimate && balancePaise > 0 && !customer) fail("Choose a customer to keep a balance due on this bill.");

    const date = todayIST();
    const fy = financialYear(date);

    const result = await db.transaction(async (tx) => {
      if (p.estimateId) {
        // Lock the estimate so it cannot be converted twice at the same moment.
        const { rows: [est] } = await tx.execute<{ id: string }>(
          sql`select id from invoices where id = ${p.estimateId} and shop_id = ${shopId} and type = 'estimate' and status = 'final' for update`,
        );
        if (!est || isEstimate) fail("That estimate cannot be converted.");
        const [done] = await tx
          .select({ no: invoices.invoiceNo })
          .from(invoices)
          .where(and(eq(invoices.estimateId, p.estimateId!), eq(invoices.status, "final")))
          .limit(1);
        if (done) fail(`This estimate is already converted to ${done.no}.`);
      }

      const [{ seq }] = await tx
        .insert(invoiceCounters)
        .values({ shopId, type: p.type, fy, lastSeq: 1 })
        .onConflictDoUpdate({
          target: [invoiceCounters.shopId, invoiceCounters.type, invoiceCounters.fy],
          set: { lastSeq: sql`${invoiceCounters.lastSeq} + 1` },
        })
        .returning({ seq: invoiceCounters.lastSeq });
      const invoiceNo = billNumber(isEstimate ? ESTIMATE_PREFIX : shop.invoicePrefix, fy, seq);

      const [inv] = await tx
        .insert(invoices)
        .values({
          shopId,
          type: p.type,
          invoiceNo,
          fy,
          seq,
          date,
          customerId: customer?.id ?? null,
          customerName: customer?.name ?? null,
          customerPhone: customer?.phone ?? null,
          customerState: customer?.state ?? null,
          interState,
          gstBp,
          subtotalPaise: totals.subtotalPaise,
          discountMode: p.discountMode,
          discountEnteredPaise: money(p.discount, "the discount"),
          discountPaise: totals.discountPaise,
          taxablePaise: totals.taxablePaise,
          cgstPaise: totals.cgstPaise,
          sgstPaise: totals.sgstPaise,
          igstPaise: totals.igstPaise,
          invoiceTotalPaise: totals.invoiceTotalPaise,
          oldGoldPaise: totals.oldGoldPaise,
          roundOffPaise: totals.roundOffPaise,
          totalPaise,
          paidPaise,
          balancePaise,
          estimateId: p.estimateId,
          notes: p.notes.trim() || null,
          createdBy: user.id,
        })
        .returning({ id: invoices.id });

      await tx.insert(invoiceLines).values(
        lines.map(({ row, calc }, i) => ({
          shopId,
          invoiceId: inv.id,
          sort: i,
          itemId: row.itemId,
          tagNo: row.tagNo,
          description: row.description,
          hsn: DEFAULT_HSN,
          metal: row.metal,
          purity: row.purity,
          huid: row.huid,
          grossWt: mgToGrams(row.grossMg),
          netWt: mgToGrams(row.netMg),
          ratePerGramPaise: calc.ratePerGramPaise,
          makingType: calc.makingType,
          makingValue: calc.makingValue,
          ...totals.lines[i],
        })),
      );

      if (oldGold.length) {
        await tx.insert(oldGoldEntries).values(
          oldGold.map((o, i) => ({
            shopId,
            invoiceId: inv.id,
            sort: i,
            description: o.description,
            metal: o.metal,
            purity: o.purity,
            grossWt: mgToGrams(o.calc.grossWtMg),
            lessBp: o.calc.lessBp,
            netWt: mgToGrams(totals.oldGold[i].netWtMg),
            ratePerGramPaise: o.calc.ratePerGramPaise,
            valuePaise: totals.oldGold[i].valuePaise,
          })),
        );
      }

      if (pays.length) {
        await tx.insert(payments).values(
          pays.map((x) => ({
            shopId,
            invoiceId: inv.id,
            mode: x.mode,
            amountPaise: x.amountPaise,
            reference: x.reference.trim() || null,
            date,
            createdBy: user.id,
          })),
        );
      }

      // A tax invoice sells the items. Only items not already sold are changed, so two bills
      // for the same piece at the same moment cannot both succeed.
      if (!isEstimate && itemIds.length) {
        const sold = await tx
          .update(items)
          .set({ status: "sold", updatedAt: new Date() })
          .where(and(eq(items.shopId, shopId), inArray(items.id, itemIds), ne(items.status, "sold")))
          .returning({ id: items.id });
        if (sold.length !== itemIds.length) fail("One of the items was just sold on another bill. Remove it and try again.");
      }

      await tx.insert(auditLog).values({
        shopId,
        userId: user.id,
        action: p.estimateId ? "convert" : "create",
        entity: p.type,
        entityId: inv.id,
        data: { invoiceNo, totalPaise, paidPaise, estimateId: p.estimateId },
      });

      return { id: inv.id, invoiceNo };
    });

    revalidatePath("/billing");
    revalidatePath("/stock");
    return result;
  } catch (err) {
    if (err instanceof BillError) return { error: err.message };
    if (err instanceof RangeError) return { error: err.message };
    console.error("saveBill failed", err);
    return { error: "Could not save the bill. Please try again." };
  }
}

// ---------- Cancel a bill (owner only)

export async function cancelBill(id: string, reason: string): Promise<{ error: string } | { ok: true }> {
  const { user, profile } = await getSession();
  if (!profile) return { error: "Your account is not linked to a shop." };
  if (profile.role !== "owner") return { error: "Only the owner can cancel a bill." };
  if (!isUuid(id)) return { error: "Bill not found." };
  const why = String(reason ?? "").trim().slice(0, 200);
  if (!why) return { error: "Enter a reason for cancelling." };
  const shopId = profile.shopId;

  try {
    await db.transaction(async (tx) => {
      const { rows: [bill] } = await tx.execute<{ type: string; status: string; invoice_no: string }>(
        sql`select type, status, invoice_no from invoices where id = ${id} and shop_id = ${shopId} for update`,
      );
      if (!bill) fail("Bill not found.");
      if (bill.status === "cancelled") fail("This bill is already cancelled.");

      await tx
        .update(invoices)
        .set({ status: "cancelled", cancelledAt: new Date(), cancelledBy: user.id, cancelReason: why })
        .where(eq(invoices.id, id));

      let restocked: string[] = [];
      if (bill.type === "tax_invoice") {
        const lineItems = await tx
          .select({ itemId: invoiceLines.itemId })
          .from(invoiceLines)
          .where(eq(invoiceLines.invoiceId, id));
        const ids = lineItems.map((l) => l.itemId).filter((v): v is string => Boolean(v));
        if (ids.length) {
          const back = await tx
            .update(items)
            .set({ status: "in_stock", updatedAt: new Date() })
            .where(and(eq(items.shopId, shopId), inArray(items.id, ids), eq(items.status, "sold")))
            .returning({ tagNo: items.tagNo });
          restocked = back.map((b) => b.tagNo);
        }
      }

      await tx.insert(auditLog).values({
        shopId,
        userId: user.id,
        action: "cancel",
        entity: bill.type,
        entityId: id,
        data: { invoiceNo: bill.invoice_no, reason: why, restocked },
      });
    });
  } catch (err) {
    if (err instanceof BillError) return { error: err.message };
    console.error("cancelBill failed", err);
    return { error: "Could not cancel the bill. Please try again." };
  }

  revalidatePath("/billing");
  revalidatePath(`/billing/${id}`);
  revalidatePath("/stock");
  return { ok: true };
}

// ---------- Receive money later against a bill's balance due

export async function recordPayment(input: {
  invoiceId: string;
  mode: "cash" | "upi" | "card" | "bank";
  amount: string;
  reference: string;
}): Promise<{ error: string } | { ok: true }> {
  const { user, profile } = await getSession();
  if (!profile) return { error: "Your account is not linked to a shop." };
  const parsed = z
    .object({
      invoiceId: z.string().refine(isUuid),
      mode: z.enum(["cash", "upi", "card", "bank"]),
      amount: z.string().max(20),
      reference: z.string().max(60),
    })
    .safeParse(input);
  if (!parsed.success) return { error: "Check the payment details." };
  const p = parsed.data;
  const shopId = profile.shopId;

  try {
    const amountPaise = money(p.amount, "the amount", true);
    if (amountPaise <= 0) fail("Enter the amount received.");
    await db.transaction(async (tx) => {
      const { rows: [bill] } = await tx.execute<{ type: string; status: string; balance_paise: string; invoice_no: string }>(
        sql`select type, status, balance_paise, invoice_no from invoices where id = ${p.invoiceId} and shop_id = ${shopId} for update`,
      );
      if (!bill) fail("Bill not found.");
      if (bill.type !== "tax_invoice" || bill.status !== "final") fail("Payments can only be added to an active tax invoice.");
      if (amountPaise > Number(bill.balance_paise)) fail("That is more than the balance due.");
      const date = todayIST();
      await tx.insert(payments).values({
        shopId,
        invoiceId: p.invoiceId,
        mode: p.mode,
        amountPaise,
        reference: p.reference.trim() || null,
        date,
        createdBy: user.id,
      });
      await tx
        .update(invoices)
        .set({
          paidPaise: sql`${invoices.paidPaise} + ${amountPaise}`,
          balancePaise: sql`${invoices.balancePaise} - ${amountPaise}`,
        })
        .where(eq(invoices.id, p.invoiceId));
      await tx.insert(auditLog).values({
        shopId,
        userId: user.id,
        action: "payment",
        entity: "tax_invoice",
        entityId: p.invoiceId,
        data: { invoiceNo: bill.invoice_no, amountPaise, mode: p.mode },
      });
    });
  } catch (err) {
    if (err instanceof BillError) return { error: err.message };
    console.error("recordPayment failed", err);
    return { error: "Could not save the payment. Please try again." };
  }
  revalidatePath(`/billing/${p.invoiceId}`);
  revalidatePath("/billing");
  revalidatePath("/customers", "layout");
  revalidatePath("/dashboard");
  return { ok: true };
}
