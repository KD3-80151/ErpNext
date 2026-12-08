import Link from "next/link";
import { and, asc, eq, inArray } from "drizzle-orm";
import { db } from "@/db";
import { items } from "@/db/schema";
import { getSession } from "@/lib/auth";
import { getLabelSettings } from "@/lib/label";
import { isUuid } from "@/lib/stock";
import { LabelSheet } from "./label-sheet";

export const metadata = { title: "Print labels" };

export default async function PrintLabelsPage({
  searchParams,
}: {
  searchParams: Promise<{ id?: string | string[] }>;
}) {
  const { profile, shop } = await getSession();
  const { id } = await searchParams;
  const ids = [id ?? []].flat().filter(isUuid).slice(0, 200);

  const rows =
    profile && ids.length
      ? await db
          .select({ id: items.id, tagNo: items.tagNo, purity: items.purity, netWt: items.netWt })
          .from(items)
          .where(and(eq(items.shopId, profile.shopId), inArray(items.id, ids)))
          .orderBy(asc(items.tagNo))
      : [];

  if (!shop || rows.length === 0) {
    return (
      <main className="flex min-h-dvh flex-col items-center justify-center gap-3 p-4">
        <p>No items selected for printing.</p>
        <Link href="/stock" className="font-medium underline">
          Back to stock
        </Link>
      </main>
    );
  }

  return <LabelSheet items={rows} label={getLabelSettings(shop.settings, shop.name)} />;
}
