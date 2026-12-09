import { eq } from "drizzle-orm";
import type { PgColumn, PgTable } from "drizzle-orm/pg-core";
import { strToU8, zipSync } from "fflate";
import { db } from "@/db";
import * as t from "@/db/schema";
import { getSession } from "@/lib/auth";
import { todayIST } from "@/lib/date";

export const runtime = "nodejs";
export const maxDuration = 60;

/** Every table that belongs to a shop, with the column that ties it to the shop. */
const TABLES: [string, PgTable, PgColumn][] = [
  ["shops", t.shops, t.shops.id],
  ["profiles", t.profiles, t.profiles.shopId],
  ["metal_rates", t.metalRates, t.metalRates.shopId],
  ["categories", t.categories, t.categories.shopId],
  ["items", t.items, t.items.shopId],
  ["item_images", t.itemImages, t.itemImages.shopId],
  ["customers", t.customers, t.customers.shopId],
  ["invoices", t.invoices, t.invoices.shopId],
  ["invoice_lines", t.invoiceLines, t.invoiceLines.shopId],
  ["old_gold_entries", t.oldGoldEntries, t.oldGoldEntries.shopId],
  ["payments", t.payments, t.payments.shopId],
  ["invoice_counters", t.invoiceCounters, t.invoiceCounters.shopId],
  ["expenses", t.expenses, t.expenses.shopId],
  ["catalogues", t.catalogues, t.catalogues.shopId],
  ["catalogue_items", t.catalogueItems, t.catalogueItems.shopId],
  ["audit_log", t.auditLog, t.auditLog.shopId],
];

function cell(v: unknown): string {
  if (v === null || v === undefined) return "";
  const s = v instanceof Date ? v.toISOString() : typeof v === "object" ? JSON.stringify(v) : String(v);
  return `"${s.replace(/"/g, '""')}"`;
}

function toCsv(rows: Record<string, unknown>[]) {
  if (!rows.length) return "";
  const cols = Object.keys(rows[0]);
  return "﻿" + [cols.map(cell).join(","), ...rows.map((r) => cols.map((c) => cell(r[c])).join(","))].join("\r\n") + "\r\n";
}

/** GET /settings/backup → a zip of all this shop's data (owner only). */
export async function GET() {
  const { profile, shop } = await getSession();
  if (!profile || !shop) return new Response("Not allowed", { status: 403 });
  if (profile.role !== "owner") return new Response("Only the owner can download a backup.", { status: 403 });

  const files: Record<string, Uint8Array> = {};
  const counts: string[] = [];
  for (const [name, table, shopCol] of TABLES) {
    const rows = (await db.select().from(table).where(eq(shopCol, profile.shopId))) as Record<string, unknown>[];
    files[`json/${name}.json`] = strToU8(JSON.stringify(rows, null, 1));
    files[`csv/${name}.csv`] = strToU8(toCsv(rows));
    counts.push(`${name}: ${rows.length} rows`);
  }
  const date = todayIST();
  files["README.txt"] = strToU8(
    [
      `Backup of ${shop.name}, made on ${date} (India time).`,
      "",
      "json/  every table exactly as stored (use these to restore).",
      "csv/   the same tables, to open in Excel. Money columns are in paise (divide by 100 for rupees).",
      "Photos are not inside this file: their web addresses are in item_images.",
      "",
      ...counts,
    ].join("\r\n"),
  );

  const zip = zipSync(files, { level: 6 });
  return new Response(new Uint8Array(zip), {
    headers: {
      "Content-Type": "application/zip",
      "Content-Disposition": `attachment; filename="backup-${date}.zip"`,
      "Cache-Control": "private, no-store",
    },
  });
}
