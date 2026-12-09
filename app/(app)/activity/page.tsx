import Link from "next/link";
import { and, desc, eq, gte, lte, sql } from "drizzle-orm";
import { History } from "lucide-react";
import { PageHeader } from "@/components/page-header";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { db } from "@/db";
import { auditLog, profiles } from "@/db/schema";
import { getSession } from "@/lib/auth";
import { formatDate, todayIST } from "@/lib/date";
import { formatINR } from "@/lib/money";
import { selectClass } from "@/lib/stock-config";
import { cn } from "@/lib/utils";

export const metadata = { title: "Activity" };

const ENTITIES = [
  ["", "Everything"],
  ["tax_invoice", "Bills"],
  ["estimate", "Estimates"],
  ["rates", "Rates"],
  ["expense", "Expenses"],
  ["catalogue", "Catalogues"],
  ["staff", "Staff"],
] as const;

const ACTION: Record<string, string> = {
  create: "Created",
  convert: "Converted from estimate",
  cancel: "Cancelled",
  payment: "Payment received",
  save: "Saved",
  delete: "Deleted",
  reset_password: "Password changed",
};
const ENTITY: Record<string, string> = {
  tax_invoice: "bill",
  estimate: "estimate",
  rates: "today's rates",
  expense: "expense",
  catalogue: "catalogue",
  staff: "staff login",
};

type Data = Record<string, unknown>;
const paise = (v: unknown) => (typeof v === "number" ? formatINR(v) : null);

function describe(entity: string, action: string, d: Data): string {
  switch (entity) {
    case "tax_invoice":
    case "estimate":
      if (action === "cancel") return `${d.invoiceNo} · reason: ${d.reason}${Array.isArray(d.restocked) && d.restocked.length ? ` · back in stock: ${d.restocked.join(", ")}` : ""}`;
      if (action === "payment") return `${d.invoiceNo} · ${paise(d.amountPaise)} by ${String(d.mode).toUpperCase()}`;
      return `${d.invoiceNo} · ${paise(d.totalPaise) ?? ""}${typeof d.paidPaise === "number" ? ` · paid ${paise(d.paidPaise)}` : ""}`;
    case "rates":
      return Object.entries((d.rates as Record<string, number>) ?? {})
        .map(([k, v]) => `${k} ${formatINR(v)}`)
        .join(" · ");
    case "expense":
      return `${d.category ?? ""} ${paise(d.amountPaise) ?? ""}${d.note ? ` · ${d.note}` : ""}`;
    case "catalogue":
      return `${d.title}${d.items ? ` · ${d.items} items` : ""}`;
    case "staff":
      return `${d.name ?? ""}${d.email ? ` (${d.email})` : ""}`;
    default:
      return "";
  }
}

export default async function ActivityPage({ searchParams }: { searchParams: Promise<{ entity?: string; from?: string; to?: string }> }) {
  const { profile } = await getSession();
  if (!profile) return null;
  if (profile.role !== "owner") {
    return (
      <div className="flex flex-col gap-5">
        <PageHeader title="Activity" />
        <p className="rounded-2xl border bg-card p-6 text-sm text-muted-foreground">Only the shop owner can see the activity log.</p>
      </div>
    );
  }
  const sp = await searchParams;
  const today = todayIST();
  const isDate = (v?: string) => Boolean(v && /^\d{4}-\d{2}-\d{2}$/.test(v));
  const from = isDate(sp.from) ? sp.from! : "";
  const to = isDate(sp.to) ? sp.to! : "";
  const entity = ENTITIES.some(([v]) => v === sp.entity) ? sp.entity! : "";
  const day = sql`(${auditLog.createdAt} at time zone 'Asia/Kolkata')::date`;

  const rows = await db
    .select({ log: auditLog, who: profiles.fullName })
    .from(auditLog)
    .leftJoin(profiles, eq(profiles.id, auditLog.userId))
    .where(
      and(
        eq(auditLog.shopId, profile.shopId),
        entity ? eq(auditLog.entity, entity) : undefined,
        from ? gte(day, from) : undefined,
        to ? lte(day, to) : undefined,
      ),
    )
    .orderBy(desc(auditLog.createdAt))
    .limit(300);

  const time = new Intl.DateTimeFormat("en-IN", { timeZone: "Asia/Kolkata", hour: "numeric", minute: "2-digit" });
  const dayKey = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata" });
  let lastDay = "";

  return (
    <div className="flex flex-col gap-5">
      <PageHeader title="Activity" description="Who did what: bills, cancellations, payments, rates, expenses, staff. Latest first." />
      <form action="/activity" className="flex flex-wrap items-end gap-2 rounded-2xl border bg-card p-3">
        <label className="grid gap-1 text-xs text-muted-foreground">
          Show
          <select name="entity" defaultValue={entity} className={cn(selectClass, "w-40")}>
            {ENTITIES.map(([v, l]) => (
              <option key={v} value={v}>
                {l}
              </option>
            ))}
          </select>
        </label>
        <label className="grid gap-1 text-xs text-muted-foreground">
          From
          <Input type="date" name="from" defaultValue={from} max={today} className="w-40" />
        </label>
        <label className="grid gap-1 text-xs text-muted-foreground">
          To
          <Input type="date" name="to" defaultValue={to} max={today} className="w-40" />
        </label>
        <Button type="submit">Show</Button>
        {(entity || from || to) && (
          <Link href="/activity" className={buttonVariants({ variant: "ghost" })}>
            Clear
          </Link>
        )}
      </form>

      {rows.length === 0 ? (
        <div className="flex flex-col items-center gap-3 rounded-2xl border border-dashed p-10 text-center text-muted-foreground">
          <History className="size-10" />
          <p className="text-sm">Nothing recorded{entity || from || to ? " for this choice" : " yet"}.</p>
        </div>
      ) : (
        <ol className="flex flex-col gap-1">
          {rows.map(({ log, who }) => {
            const d = dayKey.format(log.createdAt);
            const header = d !== lastDay ? ((lastDay = d), true) : false;
            const link = (log.entity === "tax_invoice" || log.entity === "estimate") && log.entityId ? `/billing/${log.entityId}` : log.entity === "catalogue" && log.action !== "delete" && log.entityId ? `/catalogues/${log.entityId}` : null;
            const bad = log.action === "cancel" || log.action === "delete";
            return (
              <li key={log.id}>
                {header && <p className="mt-3 mb-1 text-xs font-semibold tracking-wide text-muted-foreground uppercase">{formatDate(d)}</p>}
                <div className="flex items-start gap-3 rounded-xl border bg-card px-3 py-2.5">
                  <span className="num w-16 shrink-0 pt-0.5 text-xs text-muted-foreground">{time.format(log.createdAt)}</span>
                  <div className="min-w-0 flex-1">
                    <p className={cn("text-sm font-medium", bad && "text-destructive")}>
                      {ACTION[log.action] ?? log.action} {ENTITY[log.entity] ?? log.entity}
                      <span className="font-normal text-muted-foreground"> · by {who ?? "a removed user"}</span>
                    </p>
                    <p className="truncate text-xs text-muted-foreground">
                      {link ? (
                        <Link href={link} className="text-primary hover:underline">
                          {describe(log.entity, log.action, log.data as Data)}
                        </Link>
                      ) : (
                        describe(log.entity, log.action, log.data as Data)
                      )}
                    </p>
                  </div>
                </div>
              </li>
            );
          })}
        </ol>
      )}
    </div>
  );
}
