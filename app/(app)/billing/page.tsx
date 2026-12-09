import Link from "next/link";
import { Plus, ReceiptIndianRupee, Search } from "lucide-react";
import { PageHeader } from "@/components/page-header";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { getSession } from "@/lib/auth";
import { BILLS_PAGE_SIZE, listBills, type BillFilters } from "@/lib/billing";
import { formatDate } from "@/lib/date";
import { formatINR } from "@/lib/money";
import { selectClass } from "@/lib/stock-config";
import { cn } from "@/lib/utils";

export const metadata = { title: "Bills" };

const KEYS = ["q", "type", "from", "to"] as const;

export default async function BillsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { profile } = await getSession();
  if (!profile) return null;
  const sp = await searchParams;
  const one = (k: string) => (typeof sp[k] === "string" ? (sp[k] as string) : undefined);
  const filters: BillFilters = {};
  for (const k of KEYS) filters[k] = one(k) || undefined;
  const page = Math.max(1, Math.floor(Number(one("page"))) || 1);

  const { rows, total } = await listBills(profile.shopId, filters, page);
  const pages = Math.max(1, Math.ceil(total / BILLS_PAGE_SIZE));
  const filtered = KEYS.some((k) => filters[k]);
  const pageHref = (p: number) => {
    const q = new URLSearchParams();
    for (const k of KEYS) if (filters[k]) q.set(k, filters[k]!);
    q.set("page", String(p));
    return `/billing?${q}`;
  };

  return (
    <div className="flex flex-col gap-5">
      <PageHeader title="Bills" description={`${total} ${total === 1 ? "bill" : "bills"}${filtered ? " found" : ""}`}>
        <Link href="/billing/new" className={buttonVariants({ size: "lg" })}>
          <Plus /> New bill
        </Link>
      </PageHeader>

      <form key={JSON.stringify(filters)} action="/billing" className="flex flex-col gap-2 rounded-2xl border bg-card p-3">
        <div className="flex gap-2">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input name="q" defaultValue={filters.q} placeholder="Bill no., customer name or mobile" className="pl-9" />
          </div>
          <Button type="submit">Search</Button>
        </div>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-[1fr_1fr_1fr_auto]">
          <select name="type" aria-label="Type" className={selectClass} defaultValue={filters.type ?? ""}>
            <option value="">All types</option>
            <option value="tax_invoice">Tax invoices</option>
            <option value="estimate">Estimates</option>
          </select>
          <label className="flex items-center gap-2 text-xs text-muted-foreground">
            From
            <Input type="date" name="from" defaultValue={filters.from} />
          </label>
          <label className="col-start-2 flex items-center gap-2 text-xs text-muted-foreground sm:col-start-auto">
            To
            <Input type="date" name="to" defaultValue={filters.to} />
          </label>
          {filtered && (
            <Link href="/billing" className={cn(buttonVariants({ variant: "ghost" }), "col-start-1 row-start-2 sm:col-start-auto sm:row-start-auto")}>
              Clear
            </Link>
          )}
        </div>
      </form>

      {rows.length === 0 ? (
        <div className="flex flex-col items-center gap-3 rounded-2xl border border-dashed p-10 text-center text-muted-foreground">
          <ReceiptIndianRupee className="size-10" />
          <p className="text-sm">{filtered ? "No bills match." : "No bills yet. Make your first bill."}</p>
          {!filtered && (
            <Link href="/billing/new" className={buttonVariants()}>
              <Plus /> New bill
            </Link>
          )}
        </div>
      ) : (
        <ul className="stagger flex flex-col gap-2">
          {rows.map((b) => {
            const cancelled = b.status === "cancelled";
            return (
              <li key={b.id}>
                <Link
                  href={`/billing/${b.id}`}
                  className="flex items-center gap-3 rounded-2xl border bg-card p-3 transition-all duration-200 hover:-translate-y-0.5 hover:border-primary/30 hover:shadow-md active:scale-[0.99]"
                >
                  <div
                    className={cn(
                      "flex size-11 shrink-0 items-center justify-center rounded-xl text-xs font-bold",
                      b.type === "estimate" ? "bg-secondary text-secondary-foreground" : "bg-primary/10 text-primary",
                    )}
                  >
                    {b.type === "estimate" ? "EST" : "INV"}
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className={cn("num truncate text-sm font-semibold", cancelled && "line-through opacity-60")}>
                      {b.invoiceNo}
                    </p>
                    <p className="truncate text-xs text-muted-foreground">
                      {formatDate(b.date)} · {b.customerName ?? "Walk-in customer"}
                    </p>
                  </div>
                  <div className="shrink-0 text-right">
                    <p className={cn("num font-bold", cancelled && "line-through opacity-60")}>{formatINR(b.totalPaise)}</p>
                    {cancelled ? (
                      <span className="text-xs font-medium text-destructive">Cancelled</span>
                    ) : b.type === "tax_invoice" && b.balancePaise > 0 ? (
                      <span className="num text-xs font-medium text-amber-700">Due {formatINR(b.balancePaise)}</span>
                    ) : b.type === "tax_invoice" ? (
                      <span className="text-xs font-medium text-success">Paid</span>
                    ) : null}
                  </div>
                </Link>
              </li>
            );
          })}
        </ul>
      )}

      {pages > 1 && (
        <div className="flex items-center justify-center gap-3">
          {page > 1 && (
            <Link href={pageHref(page - 1)} className={buttonVariants({ variant: "outline" })}>
              Previous
            </Link>
          )}
          <span className="text-sm text-muted-foreground">
            Page {page} of {pages}
          </span>
          {page < pages && (
            <Link href={pageHref(page + 1)} className={buttonVariants({ variant: "outline" })}>
              Next
            </Link>
          )}
        </div>
      )}
    </div>
  );
}
