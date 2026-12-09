import Link from "next/link";
import { FileSpreadsheet, MessageCircle } from "lucide-react";
import { PageHeader } from "@/components/page-header";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { getSession } from "@/lib/auth";
import { metalLabel, paymentModeLabel } from "@/lib/billing-config";
import { formatDate, todayIST } from "@/lib/date";
import { formatINR } from "@/lib/money";
import { whatsappLink } from "@/lib/phone";
import { getRatesForDate } from "@/lib/rates";
import { gstSummary, reportRange, salesRegister } from "@/lib/reports";
import { cashBook, EXPENSE_CATEGORIES, outstandingReport, profitReport, stockReport } from "@/lib/reports-extra";
import { cn } from "@/lib/utils";
import { formatGrams } from "@/lib/weight";
import { DeleteExpenseButton, ExpenseForm } from "./expense-form";

export const metadata = { title: "Reports" };

const VIEWS = [
  { id: "sales", label: "Sales & GST", dated: true },
  { id: "stock", label: "Stock", dated: false },
  { id: "profit", label: "Profit", dated: true },
  { id: "cashbook", label: "Cash book", dated: true },
  { id: "outstanding", label: "Due from customers", dated: false },
] as const;
type View = (typeof VIEWS)[number]["id"];

const th = "py-2 pr-3 text-left text-xs font-medium text-muted-foreground whitespace-nowrap";
const thr = cn(th, "text-right");
const td = "py-2 pr-3 whitespace-nowrap";
const tdr = cn(td, "num text-right");
const money = (p: number | null) => (p === null ? "—" : formatINR(p));
const monthName = (ym: string) =>
  new Intl.DateTimeFormat("en-IN", { month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(`${ym}-01T00:00:00Z`));

function Tile({ label, value, tone }: { label: string; value: string; tone?: "good" | "bad" }) {
  return (
    <div className="rounded-2xl border bg-card p-3.5">
      <p className="text-xs text-muted-foreground">{label}</p>
      <p className={cn("num text-xl font-bold", tone === "good" && "text-success", tone === "bad" && "text-destructive")}>{value}</p>
    </div>
  );
}

function ExcelButton({ href }: { href: string }) {
  return (
    <a href={href} className={buttonVariants({ variant: "outline" })}>
      <FileSpreadsheet /> Excel
    </a>
  );
}

export default async function ReportsPage({ searchParams }: { searchParams: Promise<{ from?: string; to?: string; view?: string }> }) {
  const { profile } = await getSession();
  if (!profile) return null;
  if (profile.role !== "owner") {
    return (
      <div className="flex flex-col gap-5">
        <PageHeader title="Reports" />
        <p className="rounded-2xl border bg-card p-6 text-sm text-muted-foreground">Reports are for the shop owner only.</p>
      </div>
    );
  }
  const sp = await searchParams;
  const today = todayIST();
  const view: View = VIEWS.some((v) => v.id === sp.view) ? (sp.view as View) : "sales";
  const meta = VIEWS.find((v) => v.id === view)!;
  const { from, to } = reportRange(sp.from, sp.to, today);
  const q = `from=${from}&to=${to}`;
  const shopId = profile.shopId;

  return (
    <div className="flex flex-col gap-5">
      <PageHeader title="Reports" description={meta.dated ? `${formatDate(from)} to ${formatDate(to)}` : `As on ${formatDate(today)}`} />

      <nav className="-mx-4 flex gap-1 overflow-x-auto px-4 pb-1 md:mx-0 md:px-0" aria-label="Reports">
        {VIEWS.map((v) => (
          <Link
            key={v.id}
            href={`/reports?view=${v.id}&${q}`}
            className={cn(
              "shrink-0 rounded-full border px-4 py-2 text-sm font-medium",
              v.id === view ? "border-primary bg-primary text-primary-foreground" : "bg-card text-muted-foreground hover:text-foreground",
            )}
            aria-current={v.id === view ? "page" : undefined}
          >
            {v.label}
          </Link>
        ))}
      </nav>

      {meta.dated && (
        <form action="/reports" className="flex flex-wrap items-end gap-2 rounded-2xl border bg-card p-3">
          <input type="hidden" name="view" value={view} />
          <label className="grid gap-1 text-xs text-muted-foreground">
            From
            <Input type="date" name="from" defaultValue={from} className="w-40" />
          </label>
          <label className="grid gap-1 text-xs text-muted-foreground">
            To
            <Input type="date" name="to" defaultValue={to} className="w-40" />
          </label>
          <Button type="submit">Show</Button>
        </form>
      )}

      {view === "sales" && <SalesView shopId={shopId} from={from} to={to} q={q} />}
      {view === "stock" && <StockView shopId={shopId} today={today} />}
      {view === "profit" && <ProfitView shopId={shopId} from={from} to={to} q={q} />}
      {view === "cashbook" && <CashBookView shopId={shopId} from={from} to={to} q={q} today={today} />}
      {view === "outstanding" && <OutstandingView shopId={shopId} />}
    </div>
  );
}

async function SalesView({ shopId, from, to, q }: { shopId: string; from: string; to: string; q: string }) {
  const [register, gst] = await Promise.all([salesRegister(shopId, from, to), gstSummary(shopId, from, to)]);
  const active = register.filter((r) => r.status === "final");
  const sum = (k: "taxablePaise" | "cgstPaise" | "sgstPaise" | "igstPaise" | "invoiceTotalPaise") => active.reduce((s, r) => s + r[k], 0);
  return (
    <>
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <Tile label="Bills" value={String(active.length)} />
        <Tile label="Taxable value" value={formatINR(sum("taxablePaise"))} />
        <Tile label="GST" value={formatINR(sum("cgstPaise") + sum("sgstPaise") + sum("igstPaise"))} />
        <Tile label="Invoice value" value={formatINR(sum("invoiceTotalPaise"))} />
      </div>
      <Card>
        <CardHeader className="flex flex-row items-start justify-between gap-2">
          <div>
            <CardTitle>GST summary</CardTitle>
            <CardDescription>By month, for GSTR-1 and GSTR-3B. Cancelled bills are left out.</CardDescription>
          </div>
          <ExcelButton href={`/reports/export?kind=gst&${q}`} />
        </CardHeader>
        <CardContent className="overflow-x-auto">
          {gst.length === 0 ? (
            <p className="text-sm text-muted-foreground">No tax invoices in these dates.</p>
          ) : (
            <table className="w-full min-w-[620px] text-sm">
              <thead>
                <tr className="border-b">
                  {["Month", "Bills", "Taxable", "CGST", "SGST", "IGST", "Total GST", "Invoice value"].map((h, i) => (
                    <th key={h} className={i ? thr : th}>
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {gst.map((g) => (
                  <tr key={g.month} className="border-b last:border-0">
                    <td className={td}>{monthName(g.month)}</td>
                    <td className={tdr}>{g.bills}</td>
                    <td className={tdr}>{formatINR(g.taxablePaise)}</td>
                    <td className={tdr}>{formatINR(g.cgstPaise)}</td>
                    <td className={tdr}>{formatINR(g.sgstPaise)}</td>
                    <td className={tdr}>{formatINR(g.igstPaise)}</td>
                    <td className={cn(tdr, "font-semibold")}>{formatINR(g.gstPaise)}</td>
                    <td className={tdr}>{formatINR(g.valuePaise)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </CardContent>
      </Card>
      <Card>
        <CardHeader className="flex flex-row items-start justify-between gap-2">
          <div>
            <CardTitle>Sales register</CardTitle>
            <CardDescription>Every tax invoice in these dates. Estimates are not sales.</CardDescription>
          </div>
          <ExcelButton href={`/reports/export?kind=sales&${q}`} />
        </CardHeader>
        <CardContent className="overflow-x-auto">
          {register.length === 0 ? (
            <p className="text-sm text-muted-foreground">No tax invoices in these dates.</p>
          ) : (
            <table className="w-full min-w-[760px] text-sm">
              <thead>
                <tr className="border-b">
                  {["Date", "Bill no.", "Customer", "Taxable", "GST", "Old gold", "Net", "Due"].map((h, i) => (
                    <th key={h} className={i > 2 ? thr : th}>
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {register.map((r) => {
                  const cancelled = r.status === "cancelled";
                  return (
                    <tr key={r.id} className={cn("border-b last:border-0", cancelled && "text-muted-foreground line-through")}>
                      <td className={td}>{formatDate(r.date)}</td>
                      <td className={td}>
                        <Link href={`/billing/${r.id}`} className="num font-medium text-primary hover:underline">
                          {r.invoiceNo}
                        </Link>
                      </td>
                      <td className={cn(td, "max-w-48 truncate")}>{r.customerName ?? "Walk-in"}</td>
                      <td className={tdr}>{formatINR(r.taxablePaise)}</td>
                      <td className={tdr}>{formatINR(r.cgstPaise + r.sgstPaise + r.igstPaise)}</td>
                      <td className={tdr}>{r.oldGoldPaise ? formatINR(r.oldGoldPaise) : "—"}</td>
                      <td className={cn(tdr, "font-semibold")}>{formatINR(r.totalPaise)}</td>
                      <td className={tdr}>{r.balancePaise ? formatINR(r.balancePaise) : "—"}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </CardContent>
      </Card>
    </>
  );
}

async function StockView({ shopId, today }: { shopId: string; today: string }) {
  const { groups, totals } = await stockReport(shopId, await getRatesForDate(shopId, today));
  return (
    <>
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <Tile label="Pieces in stock" value={String(totals.pieces)} />
        <Tile label="Metal value today" value={formatINR(totals.metalValuePaise)} />
        <Tile label="Selling value (before GST)" value={formatINR(totals.sellingValuePaise)} />
        <Tile label="Purchase cost" value={formatINR(totals.costPaise)} />
      </div>
      {totals.groupsWithoutRate > 0 && (
        <p className="rounded-2xl bg-amber-50 p-3 text-sm text-amber-900">
          Some purities have no rate today, so their value is not counted. Set today&apos;s rates to include them.
        </p>
      )}
      <Card>
        <CardHeader className="flex flex-row items-start justify-between gap-2">
          <div>
            <CardTitle>Stock by category and purity</CardTitle>
            <CardDescription>Valued at today&apos;s rates. Selling value adds making, stone and other charges.</CardDescription>
          </div>
          <ExcelButton href="/reports/export?kind=stock" />
        </CardHeader>
        <CardContent className="overflow-x-auto">
          {groups.length === 0 ? (
            <p className="text-sm text-muted-foreground">No items in stock.</p>
          ) : (
            <table className="w-full min-w-[720px] text-sm">
              <thead>
                <tr className="border-b">
                  {["Category", "Purity", "Pieces", "Net wt", "Metal value", "Selling value", "Cost"].map((h, i) => (
                    <th key={h} className={i > 1 ? thr : th}>
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {groups.map((g) => (
                  <tr key={`${g.category}-${g.metal}-${g.purity}`} className="border-b last:border-0">
                    <td className={td}>{g.category}</td>
                    <td className={td}>
                      {metalLabel(g.metal)} {g.purity}
                    </td>
                    <td className={tdr}>{g.pieces}</td>
                    <td className={tdr}>{formatGrams(g.netWt)}</td>
                    <td className={tdr}>{money(g.metalValuePaise)}</td>
                    <td className={tdr}>{money(g.sellingValuePaise)}</td>
                    <td className={tdr}>
                      {formatINR(g.costPaise)}
                      {g.piecesWithoutCost > 0 && <span className="block text-[11px] text-amber-700">{g.piecesWithoutCost} without cost</span>}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </CardContent>
      </Card>
    </>
  );
}

async function ProfitView({ shopId, from, to, q }: { shopId: string; from: string; to: string; q: string }) {
  const { rows, totals } = await profitReport(shopId, from, to);
  const margin = totals.costedSalePaise ? Math.round((totals.profitPaise / totals.costedSalePaise) * 1000) / 10 : null;
  return (
    <>
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <Tile label="Items sold" value={String(rows.length)} />
        <Tile label="Sale value (before GST)" value={formatINR(totals.salePaise)} />
        <Tile label="Profit" value={formatINR(totals.profitPaise)} tone={totals.profitPaise >= 0 ? "good" : "bad"} />
        <Tile label="Margin" value={margin === null ? "—" : `${margin}%`} />
      </div>
      {totals.withoutCost > 0 && (
        <p className="rounded-2xl bg-amber-50 p-3 text-sm text-amber-900">
          {totals.withoutCost} sold item{totals.withoutCost > 1 ? "s have" : " has"} no purchase cost, so profit leaves {totals.withoutCost > 1 ? "them" : "it"} out.
          Add the cost on the item to include it.
        </p>
      )}
      <Card>
        <CardHeader className="flex flex-row items-start justify-between gap-2">
          <div>
            <CardTitle>Item-wise profit</CardTitle>
            <CardDescription>Sale value is the line total less its share of any discount, before GST.</CardDescription>
          </div>
          <ExcelButton href={`/reports/export?kind=profit&${q}`} />
        </CardHeader>
        <CardContent className="overflow-x-auto">
          {rows.length === 0 ? (
            <p className="text-sm text-muted-foreground">No stock items sold in these dates.</p>
          ) : (
            <table className="w-full min-w-[720px] text-sm">
              <thead>
                <tr className="border-b">
                  {["Date", "Bill no.", "Item", "Sale", "Cost", "Profit"].map((h, i) => (
                    <th key={h} className={i > 2 ? thr : th}>
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {rows.map((r, i) => (
                  <tr key={i} className="border-b last:border-0">
                    <td className={td}>{formatDate(r.date)}</td>
                    <td className={td}>
                      <Link href={`/billing/${r.invoiceId}`} className="num font-medium text-primary hover:underline">
                        {r.invoiceNo}
                      </Link>
                    </td>
                    <td className={cn(td, "max-w-56 truncate")}>
                      {r.tagNo} · {r.description}
                    </td>
                    <td className={tdr}>{formatINR(r.salePaise)}</td>
                    <td className={tdr}>{money(r.costPaise)}</td>
                    <td className={cn(tdr, "font-semibold", r.profitPaise !== null && (r.profitPaise >= 0 ? "text-success" : "text-destructive"))}>
                      {money(r.profitPaise)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </CardContent>
      </Card>
    </>
  );
}

async function CashBookView({ shopId, from, to, q, today }: { shopId: string; from: string; to: string; q: string; today: string }) {
  const book = await cashBook(shopId, from, to);
  return (
    <>
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <Tile label="Money in" value={formatINR(book.totalIn)} tone="good" />
        <Tile label="Money out" value={formatINR(book.totalOut)} tone="bad" />
        <Tile label="Net" value={formatINR(book.net)} tone={book.net >= 0 ? "good" : "bad"} />
        <Tile label="Cash in hand change" value={formatINR((book.byMode.cash?.in ?? 0) - (book.byMode.cash?.out ?? 0))} />
      </div>
      <Card>
        <CardHeader>
          <CardTitle>Add an expense</CardTitle>
          <CardDescription>Rent, salary, electricity and so on. Only the owner sees and adds these.</CardDescription>
        </CardHeader>
        <CardContent>
          <ExpenseForm categories={EXPENSE_CATEGORIES} today={today} />
        </CardContent>
      </Card>
      <Card>
        <CardHeader className="flex flex-row items-start justify-between gap-2">
          <div>
            <CardTitle>Cash book</CardTitle>
            <CardDescription>
              {Object.entries(book.byMode)
                .map(([m, v]) => `${paymentModeLabel(m)}: in ${formatINR(v.in)}, out ${formatINR(v.out)}`)
                .join(" · ") || "Payments received on bills and expenses paid."}
            </CardDescription>
          </div>
          <ExcelButton href={`/reports/export?kind=cashbook&${q}`} />
        </CardHeader>
        <CardContent className="overflow-x-auto">
          {book.entries.length === 0 ? (
            <p className="text-sm text-muted-foreground">Nothing in these dates.</p>
          ) : (
            <table className="w-full min-w-[680px] text-sm">
              <thead>
                <tr className="border-b">
                  {["Date", "Bill / expense", "Mode", "Details", "In", "Out", ""].map((h, i) => (
                    <th key={i} className={i > 3 ? thr : th}>
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {book.entries.map((e) => (
                  <tr key={`${e.kind}-${e.id}`} className="border-b last:border-0">
                    <td className={td}>{formatDate(e.date)}</td>
                    <td className={td}>
                      {e.invoiceId ? (
                        <Link href={`/billing/${e.invoiceId}`} className="num font-medium text-primary hover:underline">
                          {e.what}
                        </Link>
                      ) : (
                        e.what
                      )}
                    </td>
                    <td className={td}>{paymentModeLabel(e.mode)}</td>
                    <td className={cn(td, "max-w-56 truncate text-muted-foreground")}>{e.detail}</td>
                    <td className={cn(tdr, "text-success")}>{e.kind === "in" ? formatINR(e.amountPaise) : ""}</td>
                    <td className={cn(tdr, "text-destructive")}>{e.kind === "out" ? formatINR(e.amountPaise) : ""}</td>
                    <td className="py-2 text-right">{e.kind === "out" && <DeleteExpenseButton id={e.id} />}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </CardContent>
      </Card>
    </>
  );
}

async function OutstandingView({ shopId }: { shopId: string }) {
  const { rows, totalPaise } = await outstandingReport(shopId);
  return (
    <>
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <Tile label="Customers who owe" value={String(rows.length)} />
        <Tile label="Total due" value={formatINR(totalPaise)} tone={totalPaise ? "bad" : undefined} />
      </div>
      <Card>
        <CardHeader className="flex flex-row items-start justify-between gap-2">
          <div>
            <CardTitle>Due from customers</CardTitle>
            <CardDescription>Unpaid balances on active tax invoices. Tap WhatsApp to send a polite reminder.</CardDescription>
          </div>
          <ExcelButton href="/reports/export?kind=outstanding" />
        </CardHeader>
        <CardContent>
          {rows.length === 0 ? (
            <p className="text-sm text-muted-foreground">Nobody owes money. 🎉</p>
          ) : (
            <ul className="flex flex-col divide-y">
              {rows.map((r) => (
                <li key={r.customerId} className="flex items-center gap-3 py-2.5">
                  <Link href={`/customers/${r.customerId}`} className="min-w-0 flex-1 hover:underline">
                    <span className="block truncate font-medium">{r.name}</span>
                    <span className="num block text-xs text-muted-foreground">
                      +91 {r.phone} · {r.bills} bill{r.bills > 1 ? "s" : ""} · since {formatDate(r.oldest)}
                    </span>
                  </Link>
                  <span className="num shrink-0 font-semibold text-amber-700">{formatINR(r.duePaise)}</span>
                  <a
                    href={whatsappLink(r.phone, `Dear ${r.name}, a gentle reminder: ${formatINR(r.duePaise)} is pending on your bill(s) with us. Thank you!`)}
                    target="_blank"
                    rel="noreferrer"
                    className={buttonVariants({ variant: "outline", size: "icon" })}
                    aria-label={`WhatsApp reminder to ${r.name}`}
                  >
                    <MessageCircle />
                  </a>
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>
    </>
  );
}
