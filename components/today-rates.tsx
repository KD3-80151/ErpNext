import Link from "next/link";
import { TriangleAlert } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { formatDate } from "@/lib/date";
import { formatINR } from "@/lib/money";
import { GOLD_FIELDS, SILVER_FIELDS, rateKey } from "@/lib/rate-config";

type Props = {
  date: string;
  rates: Record<string, number>;
  isOwner: boolean;
  /** Show the "Update" link to /rates (not needed on the rates page itself). */
  showUpdateLink?: boolean;
};

export function TodayRates({ date, rates, isOwner, showUpdateLink = true }: Props) {
  const goldSet = GOLD_FIELDS.some((f) => rates[rateKey(f.metal, f.purity)]);
  const silverSet = SILVER_FIELDS.some((f) => rates[rateKey(f.metal, f.purity)]);
  const missing = [!goldSet && "gold", !silverSet && "silver"].filter(Boolean) as string[];

  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between gap-2">
        <CardTitle>Today&apos;s rates · {formatDate(date)}</CardTitle>
        {showUpdateLink && isOwner && (
          <Link href="/rates" className="text-sm font-medium underline">
            Update
          </Link>
        )}
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        {missing.length > 0 && (
          <div className="flex items-start gap-2 rounded-lg border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900">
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
        <RateGrid title="Gold" fields={GOLD_FIELDS} rates={rates} />
        <RateGrid title="Silver" fields={SILVER_FIELDS} rates={rates} />
      </CardContent>
    </Card>
  );
}

function RateGrid({
  title,
  fields,
  rates,
}: {
  title: string;
  fields: { metal: string; purity: string; label: string }[];
  rates: Record<string, number>;
}) {
  return (
    <div>
      <p className="mb-2 text-xs font-medium uppercase tracking-wide text-muted-foreground">{title}</p>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {fields.map((f) => {
          const v = rates[rateKey(f.metal, f.purity)];
          return (
            <div key={f.label} className="rounded-lg border bg-background p-3">
              <p className="text-xs text-muted-foreground">{f.label}</p>
              <p className={v ? "text-xl font-semibold tabular-nums" : "text-xl text-muted-foreground"}>
                {v ? formatINR(v) : "—"}
              </p>
              {v && <p className="text-[11px] text-muted-foreground">per gram</p>}
            </div>
          );
        })}
      </div>
    </div>
  );
}
