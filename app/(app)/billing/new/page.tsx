import { getSession } from "@/lib/auth";
import { getBill, getItemsByIds, toBillItemOption } from "@/lib/billing";
import { todayIST } from "@/lib/date";
import { paiseToRupeesInput } from "@/lib/money";
import { getCustomPurities } from "@/lib/purity";
import { getRatesForDate } from "@/lib/rates";
import { PageHeader } from "@/components/page-header";
import { BillForm, type BillFormInitial } from "./bill-form";

export const metadata = { title: "New bill" };

export default async function NewBillPage({ searchParams }: { searchParams: Promise<{ from?: string }> }) {
  const { profile, shop } = await getSession();
  if (!profile || !shop) return null;
  const { from } = await searchParams;
  const today = todayIST();

  const [rates, estimate] = await Promise.all([
    getRatesForDate(profile.shopId, today),
    typeof from === "string" ? getBill(profile.shopId, from) : null,
  ]);

  let initial: BillFormInitial | null = null;
  let warning: string | null = null;
  const canConvert =
    estimate &&
    estimate.bill.type === "estimate" &&
    estimate.bill.status === "final" &&
    !estimate.linked.some((l) => l.type === "tax_invoice" && l.status === "final");

  if (estimate && canConvert) {
    const { bill, lines, oldGold } = estimate;
    const ids = lines.map((l) => l.itemId).filter((v): v is string => Boolean(v));
    const stock = new Map((await getItemsByIds(profile.shopId, ids)).map((r) => [r.item.id, r]));
    const soldTags: string[] = [];
    const money = (p: number) => (p ? paiseToRupeesInput(p) : "");

    initial = {
      estimateId: bill.id,
      estimateNo: bill.invoiceNo,
      customer: bill.customerId
        ? { id: bill.customerId, name: bill.customerName ?? "", phone: bill.customerPhone ?? "", state: bill.customerState }
        : null,
      lines: lines.flatMap((l): BillFormInitial["lines"] => {
        if (l.itemId) {
          const s = stock.get(l.itemId);
          if (!s || s.item.status === "sold") {
            soldTags.push(l.tagNo ?? l.description);
            return [];
          }
          // Today's rate; the making and stone charges agreed on the estimate.
          return [
            {
              item: toBillItemOption(s),
              description: l.description,
              makingType: l.makingType,
              makingValue: money(l.makingValue),
              stone: money(l.stonePaise),
              other: money(l.otherPaise),
            },
          ];
        }
        return [
          {
            item: null,
            description: l.description,
            metal: l.metal === "silver" ? ("silver" as const) : ("gold" as const),
            purity: l.purity,
            grossWt: l.grossWt,
            netWt: l.netWt,
            makingType: l.makingType,
            makingValue: money(l.makingValue),
            stone: money(l.stonePaise),
            other: money(l.otherPaise),
          },
        ];
      }),
      oldGold: oldGold.map((o) => ({
        description: o.description ?? "",
        metal: o.metal === "silver" ? ("silver" as const) : ("gold" as const),
        purity: o.purity,
        grossWt: o.grossWt,
        lessPct: o.lessBp ? paiseToRupeesInput(o.lessBp) : "",
        rate: money(o.ratePerGramPaise),
      })),
      discountMode: bill.discountMode,
      discount: money(bill.discountEnteredPaise),
      notes: bill.notes ?? "",
    };
    if (soldTags.length) warning = `Already sold, so left off this bill: ${soldTags.join(", ")}.`;
  } else if (from) {
    warning = "That estimate cannot be converted (it may be cancelled or already converted).";
  }

  return (
    <div className="flex flex-col gap-5">
      <PageHeader
        title={initial ? "Convert estimate" : "New bill"}
        description={initial ? `From ${initial.estimateNo} · today's rates are used` : undefined}
        back={{ href: "/billing", label: "Bills" }}
      />
      <BillForm
        rates={rates}
        gstPercent={shop.gstPercent}
        shopState={shop.state}
        isOwner={profile.role === "owner"}
        initial={initial}
        warning={warning}
        customPurities={getCustomPurities(shop.settings)}
      />
    </div>
  );
}
