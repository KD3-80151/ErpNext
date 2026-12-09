import { Suspense } from "react";
import Link from "next/link";
import {
  Banknote,
  BookImage,
  Camera,
  CreditCard,
  Landmark,
  Package,
  ReceiptIndianRupee,
  Smartphone,
  TrendingUp,
  TriangleAlert,
  UserPlus,
  Wallet,
} from "lucide-react";
import { MarketRatesCard, MarketRatesSkeleton, TodayRates } from "@/components/today-rates";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { getSession } from "@/lib/auth";
import { getT } from "@/lib/i18n-server";
import { formatDate, todayIST } from "@/lib/date";
import { formatINR } from "@/lib/money";
import { getRatesForDate } from "@/lib/rates";
import { dashboardStats, last7Days, LOW_STOCK_LEVEL } from "@/lib/reports";
import { AnimatedNumber } from "@/components/animated-number";
import { SalesChart } from "@/components/sales-chart";
import { cn } from "@/lib/utils";

export const metadata = { title: "Dashboard" };

export default async function DashboardPage() {
  const { profile, shop } = await getSession();
  if (!profile || !shop) return null;
  const today = todayIST();
  const [rates, stats, t, week] = await Promise.all([
    getRatesForDate(profile.shopId, today),
    dashboardStats(profile.shopId, today),
    getT(),
    last7Days(profile.shopId, today),
  ]);
  const hour = Number(new Intl.DateTimeFormat("en-IN", { timeZone: "Asia/Kolkata", hour: "numeric", hour12: false }).format(new Date()));
  const greeting = hour < 12 ? "Good morning" : hour < 17 ? "Good afternoon" : "Good evening";
  const firstName = (profile.fullName ?? "").split(" ")[0];
  const weekTotal = week.reduce((s, d) => s + d.salesPaise, 0);
  const isOwner = profile.role === "owner";
  const actions = [
    { href: "/billing/new", label: t("New bill"), icon: ReceiptIndianRupee, primary: true },
    { href: "/stock/new", label: "Add stock", icon: Package },
    { href: "/customers/new", label: "Add customer", icon: UserPlus },
    { href: "/photos", label: "Photo", icon: Camera },
    { href: "/catalogues/new", label: "Catalogue", icon: BookImage },
    ...(isOwner ? [{ href: "/rates", label: t("Rates"), icon: TrendingUp }] : []),
  ];

  const modes = [
    { key: "cash", label: "Cash", icon: Banknote },
    { key: "upi", label: "UPI", icon: Smartphone },
    { key: "card", label: "Card", icon: CreditCard },
    { key: "bank", label: "Bank", icon: Landmark },
  ];

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-col gap-1">
        <p className="text-sm text-muted-foreground">{formatDate(today)}</p>
        <h1 className="text-2xl font-bold tracking-tight md:text-3xl">
          {greeting}
          {firstName ? `, ${firstName}` : ""} <span className="inline-block motion-safe:animate-[wave_1.6s_ease-in-out_1]">👋</span>
        </h1>
      </div>

      {/* Quick actions */}
      <div className="stagger -mx-4 flex gap-2 overflow-x-auto px-4 pb-1 md:mx-0 md:grid md:grid-cols-6 md:overflow-visible md:px-0">
        {actions.map((a) => (
          <Link
            key={a.href}
            href={a.href}
            className={cn(
              "group flex min-w-24 shrink-0 flex-col items-center gap-2 rounded-2xl border p-3 text-center text-xs font-semibold transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md active:scale-95",
              a.primary ? "border-transparent bg-primary text-primary-foreground shadow-lg shadow-primary/20" : "bg-card",
            )}
          >
            <span
              className={cn(
                "flex size-10 items-center justify-center rounded-xl transition-transform duration-300 group-hover:scale-110",
                a.primary ? "bg-white/15" : "bg-gold-soft text-primary",
              )}
            >
              <a.icon className="size-5" />
            </span>
            {a.label}
          </Link>
        ))}
      </div>

      {/* Today */}
      <div className="stagger grid grid-cols-2 gap-3 md:grid-cols-4">
        <Stat
          icon={ReceiptIndianRupee}
          label={t("Today's sales")}
          value={<AnimatedNumber value={stats.salesPaise} />}
          note={`${stats.bills} ${stats.bills === 1 ? "bill" : "bills"}`}
          highlight
        />
        <Stat icon={Wallet} label={t("Received today")} value={<AnimatedNumber value={stats.receivedPaise} />} note={t("All payment modes")} />
        <Stat icon={Package} label={t("Pieces sold today")} value={<AnimatedNumber value={stats.piecesSold} format="int" />} note={t("On tax invoices")} />
        <Stat
          icon={TriangleAlert}
          label={t("Due from customers")}
          value={<AnimatedNumber value={stats.outstandingPaise} />}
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

      <Card>
        <CardHeader className="flex flex-row items-start justify-between gap-2">
          <div>
            <CardTitle>Last 7 days</CardTitle>
            <p className="mt-0.5 text-sm text-muted-foreground">
              Sales <span className="num font-semibold text-foreground"><AnimatedNumber value={weekTotal} /></span>
            </p>
          </div>
          <Link href="/billing" className="text-sm font-medium text-primary underline">
            {t("All bills")}
          </Link>
        </CardHeader>
        <CardContent>
          <SalesChart days={week} />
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
              <ul className="stagger flex flex-col divide-y">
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
              <ul className="stagger flex flex-col divide-y">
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
  value: React.ReactNode;
  note: string;
  highlight?: boolean;
  warn?: boolean;
}) {
  return (
    <div
      className={cn(
        "flex flex-col gap-1 rounded-2xl border p-3.5 shadow-[0_1px_2px_oklch(0.3_0.04_40/0.06)] transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md",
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
