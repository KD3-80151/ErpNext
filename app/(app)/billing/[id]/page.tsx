import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowRightLeft, Plus } from "lucide-react";
import { PageHeader } from "@/components/page-header";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { getSession } from "@/lib/auth";
import { getBill } from "@/lib/billing";
import { BILL_TYPE_LABEL, metalLabel, paymentModeLabel } from "@/lib/billing-config";
import { amountInWords } from "@/lib/calc/words";
import { formatDate } from "@/lib/date";
import { formatINR, paiseToRupeesInput } from "@/lib/money";
import { rateUnitLabel } from "@/lib/purity";
import { cn } from "@/lib/utils";
import { formatGrams } from "@/lib/weight";
import { whatsappLink } from "@/lib/phone";
import { BillShareActions, RecordPaymentButton } from "./bill-actions";
import { CancelBillButton } from "./cancel-bill";

export const metadata = { title: "Bill" };

function making(type: string, value: number) {
  if (type === "percent") return `${paiseToRupeesInput(value)}%`;
  if (type === "per_gram") return `${formatINR(value)}/g`;
  return "fixed";
}

export default async function BillPage({ params }: { params: Promise<{ id: string }> }) {
  const { profile, shop } = await getSession();
  if (!profile || !shop) return null;
  const { id } = await params;
  const data = await getBill(profile.shopId, id);
  if (!data) notFound();
  const { bill, lines, oldGold, payments, linked } = data;

  const isEstimate = bill.type === "estimate";
  const cancelled = bill.status === "cancelled";
  const converted = linked.find((l) => l.type === "tax_invoice" && l.status === "final");
  const fromEstimate = linked.find((l) => l.type === "estimate");
  const half = bill.gstBp / 200;

  const waText = [
    `Dear ${bill.customerName ?? "Customer"},`,
    `Thank you for shopping at ${shop.name}.`,
    `${isEstimate ? "Estimate" : "Bill"} ${bill.invoiceNo} dated ${formatDate(bill.date)}`,
    `Amount: ${formatINR(bill.totalPaise)}`,
    ...(!isEstimate ? [`Paid: ${formatINR(bill.paidPaise)}`, ...(bill.balancePaise > 0 ? [`Balance due: ${formatINR(bill.balancePaise)}`] : [])] : []),
    ...lines.map((l) => `• ${l.description} (${metalLabel(l.metal)} ${l.purity}, ${l.netWt} g): ${formatINR(l.lineTotalPaise)}`),
  ].join("\n");
  const whatsappHref = bill.customerPhone
    ? whatsappLink(bill.customerPhone, waText)
    : `https://wa.me/?text=${encodeURIComponent(waText)}`;

  const row = (label: string, value: React.ReactNode, strong = false) => (
    <div className={cn("flex items-center justify-between gap-3", strong && "font-semibold")}>
      <span className={strong ? "" : "text-muted-foreground"}>{label}</span>
      <span className="num">{value}</span>
    </div>
  );

  return (
    <div className="flex flex-col gap-5">
      <PageHeader
        back={{ href: "/billing", label: "Bills" }}
        title={<span className="num">{bill.invoiceNo}</span>}
        description={`${BILL_TYPE_LABEL[bill.type]} · ${formatDate(bill.date)}`}
      >
        {!cancelled && isEstimate && !converted && (
          <Link href={`/billing/new?from=${bill.id}`} className={buttonVariants({ size: "lg" })}>
            <ArrowRightLeft /> Convert to tax invoice
          </Link>
        )}
        {!cancelled && !isEstimate && bill.balancePaise > 0 && <RecordPaymentButton id={bill.id} balancePaise={bill.balancePaise} />}
        {!cancelled && profile.role === "owner" && <CancelBillButton id={bill.id} isInvoice={!isEstimate} />}
        <Link href="/billing/new" className={buttonVariants({ variant: "outline", size: "lg" })}>
          <Plus /> New bill
        </Link>
      </PageHeader>

      <BillShareActions id={bill.id} fileName={`${bill.invoiceNo.replace(/\//g, "-")}.pdf`} whatsappHref={whatsappHref} />

      {cancelled && (
        <div className="rounded-2xl border border-destructive/30 bg-destructive/5 p-3 text-sm text-destructive">
          <p className="font-semibold">Cancelled{bill.cancelledAt ? ` on ${formatDate(bill.cancelledAt.toISOString().slice(0, 10))}` : ""}</p>
          {bill.cancelReason && <p>Reason: {bill.cancelReason}</p>}
        </div>
      )}
      {converted && (
        <p className="rounded-2xl bg-accent p-3 text-sm text-accent-foreground">
          Converted to tax invoice{" "}
          <Link href={`/billing/${converted.id}`} className="num font-semibold underline">
            {converted.invoiceNo}
          </Link>
        </p>
      )}
      {fromEstimate && (
        <p className="rounded-2xl bg-secondary p-3 text-sm">
          Made from estimate{" "}
          <Link href={`/billing/${fromEstimate.id}`} className="num font-semibold underline">
            {fromEstimate.invoiceNo}
          </Link>
        </p>
      )}

      <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_340px]">
        <div className="flex min-w-0 flex-col gap-4">
          <Card size="sm">
            <CardContent>
              <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">Customer</p>
              {bill.customerId ? (
                <Link href={`/customers/${bill.customerId}`} className="mt-1 block hover:underline">
                  <span className="font-semibold">{bill.customerName}</span>
                  <span className="num text-sm text-muted-foreground">
                    {" "}
                    · +91 {bill.customerPhone}
                    {bill.customerState ? ` · ${bill.customerState}` : ""}
                  </span>
                </Link>
              ) : (
                <p className="mt-1 font-semibold">Walk-in customer</p>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Items</CardTitle>
            </CardHeader>
            <CardContent className="flex flex-col divide-y">
              {lines.map((l) => (
                <div key={l.id} className="flex flex-col gap-1 py-3 first:pt-0 last:pb-0">
                  <div className="flex items-start justify-between gap-3">
                    <p className="min-w-0 font-semibold">
                      {l.tagNo ? `${l.tagNo} · ` : ""}
                      {l.description}
                    </p>
                    <p className="num shrink-0 font-bold">{formatINR(l.lineTotalPaise)}</p>
                  </div>
                  <p className="num text-xs text-muted-foreground">
                    {metalLabel(l.metal)} {l.purity} · Net {formatGrams(l.netWt)}
                    {l.grossWt !== l.netWt ? ` (gross ${formatGrams(l.grossWt)})` : ""}
                    {l.huid ? ` · HUID ${l.huid}` : ""} · HSN {l.hsn}
                  </p>
                  <p className="num text-xs text-muted-foreground">
                    Metal {formatINR(l.metalValuePaise)} @ {formatINR(l.ratePerGramPaise)}/{rateUnitLabel(l.metal)} · Making {formatINR(l.makingPaise)} (
                    {making(l.makingType, l.makingValue)})
                    {l.stonePaise ? ` · Stone ${formatINR(l.stonePaise)}` : ""}
                    {l.otherPaise ? ` · Other ${formatINR(l.otherPaise)}` : ""}
                  </p>
                </div>
              ))}
            </CardContent>
          </Card>

          {oldGold.length > 0 && (
            <Card>
              <CardHeader>
                <CardTitle>Old gold exchange</CardTitle>
              </CardHeader>
              <CardContent className="flex flex-col divide-y">
                {oldGold.map((o) => (
                  <div key={o.id} className="flex items-start justify-between gap-3 py-2.5 first:pt-0 last:pb-0">
                    <div className="min-w-0">
                      <p className="font-medium">
                        {o.description || "Old gold"} · {metalLabel(o.metal)} {o.purity}
                      </p>
                      <p className="num text-xs text-muted-foreground">
                        {formatGrams(o.grossWt)} less {paiseToRupeesInput(o.lessBp)}% = {formatGrams(o.netWt)} @{" "}
                        {formatINR(o.ratePerGramPaise)}/{rateUnitLabel(o.metal)}
                      </p>
                    </div>
                    <p className="num shrink-0 font-semibold">− {formatINR(o.valuePaise)}</p>
                  </div>
                ))}
              </CardContent>
            </Card>
          )}

          {!isEstimate && (
            <Card>
              <CardHeader>
                <CardTitle>Payments</CardTitle>
              </CardHeader>
              <CardContent className="flex flex-col gap-2 text-sm">
                {payments.length === 0 && <p className="text-muted-foreground">No payment recorded.</p>}
                {payments.map((p) => (
                  <div key={p.id} className="flex items-center justify-between gap-3">
                    <span>
                      {paymentModeLabel(p.mode)}
                      {p.reference ? <span className="text-muted-foreground"> · {p.reference}</span> : null}
                    </span>
                    <span className="num font-medium">{formatINR(p.amountPaise)}</span>
                  </div>
                ))}
              </CardContent>
            </Card>
          )}

          {bill.notes && (
            <Card size="sm">
              <CardContent className="text-sm">
                <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">Notes</p>
                <p className="mt-1 whitespace-pre-wrap">{bill.notes}</p>
              </CardContent>
            </Card>
          )}
        </div>

        <Card className="lg:sticky lg:top-6">
          <CardHeader>
            <CardTitle>Summary</CardTitle>
          </CardHeader>
          <CardContent className="flex flex-col gap-2 text-sm">
            {row("Items total", formatINR(bill.subtotalPaise))}
            {bill.discountPaise > 0 &&
              row(
                bill.discountMode === "after_gst" ? `Discount (₹${paiseToRupeesInput(bill.discountEnteredPaise)} off final)` : "Discount",
                `− ${formatINR(bill.discountPaise)}`,
              )}
            {!isEstimate && (
              <>
                {row("Taxable value", formatINR(bill.taxablePaise), true)}
                {bill.interState ? (
                  row(`IGST ${bill.gstBp / 100}%`, formatINR(bill.igstPaise))
                ) : (
                  <>
                    {row(`CGST ${half}%`, formatINR(bill.cgstPaise))}
                    {row(`SGST ${half}%`, formatINR(bill.sgstPaise))}
                  </>
                )}
                {row("Invoice total", formatINR(bill.invoiceTotalPaise), true)}
              </>
            )}
            {bill.oldGoldPaise > 0 && row("Old gold", `− ${formatINR(bill.oldGoldPaise)}`)}
            {bill.roundOffPaise !== 0 &&
              row("Round off", `${bill.roundOffPaise > 0 ? "+" : "−"} ${formatINR(Math.abs(bill.roundOffPaise))}`)}
          </CardContent>
          <div className="mt-1 border-t bg-gold-soft px-4 py-3">
            <div className="flex items-center justify-between gap-3">
              <span className="font-semibold">{isEstimate ? "Estimate total" : "Customer pays"}</span>
              <span className="num text-2xl font-bold text-primary">{formatINR(bill.totalPaise)}</span>
            </div>
            <p className="mt-1 text-xs text-muted-foreground">{amountInWords(bill.totalPaise)}</p>
          </div>
          {!isEstimate && (
            <CardContent className="flex flex-col gap-1 pt-3 text-sm">
              {row("Paid", formatINR(bill.paidPaise))}
              {row("Balance due", formatINR(bill.balancePaise), true)}
            </CardContent>
          )}
        </Card>
      </div>
    </div>
  );
}
