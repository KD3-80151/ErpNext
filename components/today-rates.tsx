import Link from "next/link";
import { Globe, Store, TriangleAlert } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { formatDate } from "@/lib/date";
import { formatINR } from "@/lib/money";
import { GOLD_FIELDS, SILVER_FIELDS, rateKey } from "@/lib/rate-config";
import { getT } from "@/lib/i18n-server";
import { marketRates } from "@/lib/services/market-rates";

type Props = {
  date: string;
  rates: Record<string, number>;
  isOwner: boolean;
  /** Show the "Update" link to /rates (not needed on the rates page itself). */
  showUpdateLink?: boolean;
};

/** The shop's own rates for today: gold per gram, silver per kg. */
export async function TodayRates({ date, rates, isOwner, showUpdateLink = true }: Props) {
  const t = await getT();
  const goldSet = GOLD_FIELDS.some((f) => rates[rateKey(f.metal, f.purity)]);
  const silverSet = SILVER_FIELDS.some((f) => rates[rateKey(f.metal, f.purity)]);
  const missing = [!goldSet && "gold", !silverSet && "silver"].filter(Boolean) as string[];

  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Store className="size-4 text-primary" />
          <CardTitle>
            {t("Our rates")} · {formatDate(date)}
          </CardTitle>
        </div>
        {showUpdateLink && isOwner && (
          <Link href="/rates" className="text-sm font-medium text-primary underline">
            {t("Update")}
          </Link>
        )}
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        {missing.length > 0 && (
          <div className="flex items-start gap-2 rounded-xl border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900">
            <TriangleAlert className="mt-0.5 size-4 shrink-0" />
            <p>
              Today&apos;s {missing.join(" and ")} rate is not set.{" "}
              {isOwner ? (
                <Link href="/rates" className="font-medium underline">
                  Set it now
                </Link>
              ) : (
                "Ask the owner to set it before billing."
              )}
            </p>
          </div>
        )}
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
          {[...GOLD_FIELDS, ...SILVER_FIELDS].map((f) => {
            const v = rates[rateKey(f.metal, f.purity)];
            return (
              <RateTile
                key={f.label}
                label={f.label}
                value={v ? formatINR(v) : "—"}
                unit={t(f.metal === "silver" ? "per kg" : "per gram")}
                muted={!v}
              />
            );
          })}
        </div>
      </CardContent>
    </Card>
  );
}

function RateTile({ label, value, unit, muted }: { label: string; value: string; unit: string; muted?: boolean }) {
  return (
    <div className="rounded-xl border bg-background p-3">
      <p className="text-xs text-muted-foreground">{label}</p>
      <p className={muted ? "text-xl text-muted-foreground" : "num text-xl font-semibold"}>{value}</p>
      <p className="text-[11px] text-muted-foreground">{unit}</p>
    </div>
  );
}

/** Live international rates converted to rupees (server component, loads separately). */
export async function MarketRatesCard() {
  const [m, t] = await Promise.all([marketRates.getRates(), getT()]);
  const time = m?.updatedAt
    ? new Intl.DateTimeFormat("en-IN", { timeZone: "Asia/Kolkata", hour: "numeric", minute: "2-digit", day: "2-digit", month: "short" }).format(new Date(m.updatedAt))
    : null;
  return (
    <Card>
      <CardHeader>
        <div className="flex items-center gap-2">
          <Globe className="size-4 text-[oklch(0.6_0.12_75)]" />
          <CardTitle>{t("Live market rate")}</CardTitle>
        </div>
        <CardDescription>
          {m
            ? `International price in ₹, before Indian import duty and GST, so lower than shop rates. Updated ${time}.`
            : "Could not load the market rate right now. It will try again shortly."}
        </CardDescription>
      </CardHeader>
      {m && (
        <CardContent className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <RateTile label="Gold 24K" value={formatINR(Math.round(m.goldPerGramPaise / 100) * 100)} unit={t("per gram")} />
          <RateTile label="Gold 24K" value={formatINR(Math.round(m.goldPerGramPaise / 10) * 100)} unit={t("per 10 grams")} />
          <RateTile label="Gold 22K (91.6%)" value={formatINR(Math.round((m.goldPerGramPaise * 0.916) / 100) * 100)} unit={t("per gram")} />
          <RateTile label="Silver 999" value={formatINR(Math.round(m.silverPerKgPaise / 100) * 100)} unit={t("per kg")} />
        </CardContent>
      )}
    </Card>
  );
}

export function MarketRatesSkeleton() {
  return <div className="h-44 animate-pulse rounded-2xl bg-muted" aria-busy="true" />;
}
