import Link from "next/link";
import { FileSpreadsheet } from "lucide-react";
import { PageHeader } from "@/components/page-header";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { getSession } from "@/lib/auth";
import { formatDate, todayIST } from "@/lib/date";
import { formatINR } from "@/lib/money";
import { gstSummary, reportRange, salesRegister } from "@/lib/reports";
import { cn } from "@/lib/utils";

export const metadata = { title: "Reports" };

const monthName = (ym: string) =>
  new Intl.DateTimeFormat("en-IN", { month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(`${ym}-01T00:00:00Z`));

export default async function ReportsPage({ searchParams }: { searchParams: Promise<{ from?: string; to?: string }> }) {
  const { profile } = await getSession();
  if (!profile) return null;
  const sp = await searchParams;
  const { from, to } = reportRange(sp.from, sp.to, todayIST());
  const [register, gst] = await Promise.all([salesRegister(profile.shopId, from, to), gstSummary(profile.shopId, from, to)]);
  const active = register.filter((r) => r.status === "final");
  const sum = (k: keyof (typeof active)[number]) => active.reduce((s, r) => s + Number(r[k]), 0);
  const q = `from=${from}&to=${to}`;
  const th = "py-2 pr-3 text-left text-xs font-medium text-muted-foreground whitespace-nowrap";
  const thr = cn(th, "text-right");
  const td = "py-2 pr-3 whitespace-nowrap";
  const tdr = cn(td, "num text-right");

  return (
    <div className="flex flex-col gap-5">
      <PageHeader title="Reports" description={`${formatDate(from)} to ${formatDate(to)}`} />

      <form action="/reports" className="flex flex-wrap items-end gap-2 rounded-2xl border bg-card p-3">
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

      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        {[
          ["Bills", String(active.length)],
          ["Taxable value", formatINR(sum("taxablePaise"))],
          ["GST", formatINR(sum("cgstPaise") + sum("sgstPaise") + sum("igstPaise"))],
          ["Invoice value", formatINR(sum("invoiceTotalPaise"))],
        ].map(([label, value]) => (
          <div key={label} className="rounded-2xl border bg-card p-3.5">
            <p className="text-xs text-muted-foreground">{label}</p>
            <p className="num text-xl font-bold">{value}</p>
          </div>
        ))}
      </div>

      <Card>
        <CardHeader className="flex flex-row items-start justify-between gap-2">
          <div>
            <CardTitle>GST summary</CardTitle>
            <CardDescription>By month, for GSTR-1 and GSTR-3B. Cancelled bills are left out.</CardDescription>
          </div>
          <a href={`/reports/export?kind=gst&${q}`} className={buttonVariants({ variant: "outline" })}>
            <FileSpreadsheet /> Excel
          </a>
        </CardHeader>
        <CardContent className="overflow-x-auto">
          {gst.length === 0 ? (
            <p className="text-sm text-muted-foreground">No tax invoices in these dates.</p>
          ) : (
            <table className="w-full min-w-[620px] text-sm">
              <thead>
                <tr className="border-b">
                  <th className={th}>Month</th>
                  <th className={thr}>Bills</th>
                  <th className={thr}>Taxable</th>
                  <th className={thr}>CGST</th>
                  <th className={thr}>SGST</th>
                  <th className={thr}>IGST</th>
                  <th className={thr}>Total GST</th>
                  <th className={thr}>Invoice value</th>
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
          <a href={`/reports/export?kind=sales&${q}`} className={buttonVariants({ variant: "outline" })}>
            <FileSpreadsheet /> Excel
          </a>
        </CardHeader>
        <CardContent className="overflow-x-auto">
          {register.length === 0 ? (
            <p className="text-sm text-muted-foreground">No tax invoices in these dates.</p>
          ) : (
            <table className="w-full min-w-[760px] text-sm">
              <thead>
                <tr className="border-b">
                  <th className={th}>Date</th>
                  <th className={th}>Bill no.</th>
                  <th className={th}>Customer</th>
                  <th className={thr}>Taxable</th>
                  <th className={thr}>GST</th>
                  <th className={thr}>Old gold</th>
                  <th className={thr}>Net</th>
                  <th className={thr}>Due</th>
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
    </div>
  );
}
