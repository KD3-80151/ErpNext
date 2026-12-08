import Link from "next/link";
import { notFound } from "next/navigation";
import { Printer } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { getSession } from "@/lib/auth";
import { paiseToRupeesInput } from "@/lib/money";
import { getItem, listCategories } from "@/lib/stock";
import { ItemForm } from "../item-form";

export const metadata = { title: "Edit item" };

const money = (paise: number) => (paise ? paiseToRupeesInput(paise) : "");

export default async function EditItemPage({ params }: { params: Promise<{ id: string }> }) {
  const { profile } = await getSession();
  if (!profile) return null;
  const { id } = await params;
  const [row, categories] = await Promise.all([getItem(profile.shopId, id), listCategories(profile.shopId)]);
  if (!row) notFound();

  const { item } = row;
  const isOwner = profile.role === "owner";

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center justify-between gap-2">
        <h1 className="text-2xl font-semibold tracking-tight">Item {item.tagNo}</h1>
        <Link href={`/print/labels?id=${item.id}`} className={buttonVariants({ variant: "outline", size: "lg" })}>
          <Printer /> Print label
        </Link>
      </div>
      <ItemForm
        key={item.updatedAt.toISOString()}
        shopId={profile.shopId}
        isOwner={isOwner}
        itemId={item.id}
        photoUrl={row.photo}
        categories={categories}
        initial={{
          name: item.name ?? "",
          categoryId: item.categoryId,
          metal: item.metal === "silver" ? "silver" : "gold",
          purity: item.purity,
          grossWt: item.grossWt,
          stoneWt: Number(item.stoneWt) ? item.stoneWt : "",
          huid: item.huid ?? "",
          makingType: item.makingType,
          makingValue: money(item.makingValue),
          stoneCharges: money(item.stoneChargesPaise),
          otherCharges: money(item.otherChargesPaise),
          status: item.status,
          supplier: item.supplier ?? "",
          // Never send the purchase cost to a staff member's browser.
          purchaseCost: isOwner && item.purchaseCostPaise !== null ? paiseToRupeesInput(item.purchaseCostPaise) : "",
          notes: item.notes ?? "",
        }}
      />
    </div>
  );
}
