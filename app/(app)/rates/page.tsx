import { TodayRates } from "@/components/today-rates";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { getSession } from "@/lib/auth";
import { formatDate, todayIST } from "@/lib/date";
import { formatINR, paiseToRupeesInput } from "@/lib/money";
import { ALL_RATE_FIELDS, rateKey } from "@/lib/rate-config";
import { getRateHistory, getRatesForDate } from "@/lib/rates";
import { RateForm } from "./rate-form";

export const metadata = { title: "Rates" };

export default async function RatesPage() {
  const { profile } = await getSession();
  if (!profile) return null;
  const isOwner = profile.role === "owner";
  const today = todayIST();

  const [todayRates, history] = await Promise.all([
    getRatesForDate(profile.shopId, today),
    getRateHistory(profile.shopId, today, 30),
  ]);

  const initial: Record<string, string> = {};
  for (const [key, paise] of Object.entries(todayRates)) initial[key] = paiseToRupeesInput(paise);

  // Latest earlier value for each rate, used as input placeholders.
  const lastKnown: Record<string, string> = {};
  for (const h of history) {
    if (h.date === today) continue;
    for (const [key, paise] of Object.entries(h.rates)) {
      if (!lastKnown[key]) lastKnown[key] = paiseToRupeesInput(paise);
    }
  }

  return (
    <div className="flex flex-col gap-6">
      <h1 className="text-2xl font-semibold tracking-tight">Rates</h1>

      <TodayRates date={today} rates={todayRates} isOwner={isOwner} showUpdateLink={false} />

      {isOwner ? (
        <Card>
          <CardHeader>
            <CardTitle>Set today&apos;s rates</CardTitle>
            <CardDescription>
              Rate per gram in ₹. Saving again today replaces today&apos;s rates. Old days are never changed.
            </CardDescription>
          </CardHeader>
          <CardContent>
            {/* key forces a fresh form after today's rates change */}
            <RateForm key={JSON.stringify(initial)} initial={initial} lastKnown={lastKnown} />
          </CardContent>
        </Card>
      ) : (
        <p className="text-sm text-muted-foreground">Only the owner can change rates.</p>
      )}

      <Card>
        <CardHeader>
          <CardTitle>Rate history</CardTitle>
          <CardDescription>Last 30 days, ₹ per gram.</CardDescription>
        </CardHeader>
        <CardContent>
          {history.length === 0 ? (
            <p className="text-sm text-muted-foreground">No rates entered yet.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[560px] text-sm">
                <thead>
                  <tr className="border-b text-left text-xs text-muted-foreground">
                    <th className="py-2 pr-3 font-medium">Date</th>
                    {ALL_RATE_FIELDS.map((f) => (
                      <th key={f.label} className="py-2 pr-3 text-right font-medium">
                        {f.label}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {history.map((h) => (
                    <tr key={h.date} className="border-b last:border-0">
                      <td className="py-2 pr-3 whitespace-nowrap">{formatDate(h.date)}</td>
                      {ALL_RATE_FIELDS.map((f) => {
                        const v = h.rates[rateKey(f.metal, f.purity)];
                        return (
                          <td key={f.label} className="py-2 pr-3 text-right tabular-nums">
                            {v ? formatINR(v) : <span className="text-muted-foreground">—</span>}
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
