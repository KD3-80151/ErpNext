import { Suspense } from "react";
import Link from "next/link";
import { Banknote, CreditCard, Landmark, Package, Plus, ReceiptIndianRupee, Smartphone, TriangleAlert, Wallet } from "lucide-react";
import { PageHeader } from "@/components/page-header";
import { MarketRatesCard, MarketRatesSkeleton, TodayRates } from "@/components/today-rates";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { getSession } from "@/lib/auth";
import { getT } from "@/lib/i18n-server";
import { formatDate, todayIST } from "@/lib/date";
import { formatINR } from "@/lib/money";
import { getRatesForDate } from "@/lib/rates";
import { dashboardStats, LOW_STOCK_LEVEL } from "@/lib/reports";
import { cn } from "@/lib/utils";

export const metadata = { title: "Dashboard" };

export default async function DashboardPage() {
  const { profile, shop } = await getSession();
  if (!profile || !shop) return null;
  const today = todayIST();
  const [rates, stats, t] = await Promise.all([getRatesForDate(profile.shopId, today), dashboardStats(profile.shopId, today), getT()]);

  const modes = [
    { key: "cash", label: "Cash", icon: Banknote },
    { key: "upi", label: "UPI", icon: Smartphone },
    { key: "card", label: "Card", icon: CreditCard },
    { key: "bank", label: "Bank", icon: Landmark },
  ];

  return (
    <div className="flex flex-col gap-5">
      <PageHeader title="Dashboard" description={`${shop.name} · ${formatDate(today)}`}>
        <Link href="/billing/new" className={buttonVariants({ size: "lg" })}>
          <Plus /> {t("New bill")}
        </Link>
      </PageHeader>

      {/* Today */}
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <Stat
          icon={ReceiptIndianRupee}
          label={t("Today's sales")}
          value={formatINR(stats.salesPaise)}
          note={`${stats.bills} ${stats.bills === 1 ? "bill" : "bills"}`}
          highlight
        />
        <Stat icon={Wallet} label={t("Received today")} value={formatINR(stats.receivedPaise)} note={t("All payment modes")} />
        <Stat icon={Package} label={t("Pieces sold today")} value={String(stats.piecesSold)} note={t("On tax invoices")} />
        <Stat
          icon={TriangleAlert}
          label={t("Due from customers")}
          value={formatINR(stats.outstandingPaise)}
          note={`${stats.billsWithDue} ${stats.billsWithDue === 1 ? "bill" : "bills"} unpaid`}
          warn={stats.outstandingPaise > 0}
        />
      </div>

      <Card size="sm">
        <CardContent className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          {modes.map(({ key, label, icon: Icon }) => (
            <div key={key} className="flex items-center gap-2 rounded-xl bg-muted/60 px-3 py-2">
              <Icon className="size-4 text-muted-foreground" />
              <span className="text-sm text-muted-foreground">{t(label)}</span>
              <span className="num ml-auto text-sm font-semibold">{formatINR(stats.byMode[key] ?? 0)}</span>
            </div>
          ))}
        </CardContent>
      </Card>

      {/* Rates: live market first, then the shop's own */}
      <Suspense fallback={<MarketRatesSkeleton />}>
        <MarketRatesCard />
      </Suspense>
      <TodayRates date={today} rates={rates} isOwner={profile.role === "owner"} />

      <div className="grid gap-5 md:grid-cols-2">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between gap-2">
            <CardTitle>{t("Recent bills")}</CardTitle>
            <Link href="/billing" className="text-sm font-medium text-primary underline">
              {t("All bills")}
            </Link>
          </CardHeader>
          <CardContent>
            {stats.recent.length === 0 ? (
              <p className="text-sm text-muted-foreground">No bills yet.</p>
            ) : (
              <ul className="flex flex-col divide-y">
                {stats.recent.map((b) => (
                  <li key={b.id}>
                    <Link href={`/billing/${b.id}`} className="flex items-center justify-between gap-3 py-2 hover:opacity-80">
                      <span className="min-w-0">
                        <span className={cn("num block truncate text-sm font-semibold", b.status === "cancelled" && "line-through opacity-60")}>
                          {b.invoiceNo}
                        </span>
                        <span className="block truncate text-xs text-muted-foreground">{b.customerName ?? "Walk-in customer"}</span>
                      </span>
                      <span className={cn("num shrink-0 font-semibold", b.status === "cancelled" && "line-through opacity-60")}>
                        {formatINR(b.totalPaise)}
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between gap-2">
            <CardTitle>{t("Low stock")}</CardTitle>
            <span className="text-xs text-muted-foreground">{LOW_STOCK_LEVEL} or fewer pieces</span>
          </CardHeader>
          <CardContent>
            {stats.lowStock.length === 0 ? (
              <p className="text-sm text-muted-foreground">All categories have enough stock.</p>
            ) : (
              <ul className="flex flex-col divide-y">
                {stats.lowStock.map((c) => (
                  <li key={c.name} className="flex items-center justify-between py-2 text-sm">
                    <span>{c.name}</span>
                    <span className={cn("num rounded-full px-2 py-0.5 text-xs font-semibold", c.inStock === 0 ? "bg-destructive/10 text-destructive" : "bg-amber-100 text-amber-800")}>
                      {c.inStock === 0 ? t("None left") : `${c.inStock} left`}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

function Stat({
  icon: Icon,
  label,
  value,
  note,
  highlight,
  warn,
}: {
  icon: React.ComponentType<{ className?: string }>;
  label: string;
  value: string;
  note: string;
  highlight?: boolean;
  warn?: boolean;
}) {
  return (
    <div
      className={cn(
        "flex flex-col gap-1 rounded-2xl border p-3.5 shadow-[0_1px_2px_oklch(0.3_0.04_40/0.06)]",
        highlight ? "border-transparent bg-primary text-primary-foreground" : "bg-card",
      )}
    >
      <div className={cn("flex items-center gap-1.5 text-xs font-medium", highlight ? "text-primary-foreground/80" : "text-muted-foreground")}>
        <Icon className="size-3.5" /> {label}
      </div>
      <p className={cn("num truncate text-xl font-bold md:text-2xl", warn && "text-amber-700")}>{value}</p>
      <p className={cn("text-xs", highlight ? "text-primary-foreground/75" : "text-muted-foreground")}>{note}</p>
    </div>
  );
}
