"use client";

import { useState } from "react";
import { formatINR } from "@/lib/money";

type Day = { date: string; label: string; salesPaise: number; bills: number };

/**
 * Last 7 days of sales as thin bars (one series, so no legend). Each bar is a hover/focus target
 * showing the exact amount; a hidden table gives the same numbers to screen readers.
 */
export function SalesChart({ days }: { days: Day[] }) {
  const [active, setActive] = useState<number | null>(null);
  const max = Math.max(...days.map((d) => d.salesPaise), 1);
  const H = 120;
  const total = days.reduce((s, d) => s + d.salesPaise, 0);

  return (
    <div className="relative">
      <div className="flex h-[150px] items-end gap-2 border-b border-border pb-0" role="img" aria-label={`Sales in the last 7 days, ${formatINR(total)} in total`}>
        {days.map((d, i) => {
          const h = d.salesPaise ? Math.max(4, Math.round((d.salesPaise / max) * H)) : 2;
          return (
            <button
              key={d.date}
              type="button"
              className="group relative flex h-full flex-1 cursor-default flex-col items-center justify-end outline-none"
              onPointerEnter={() => setActive(i)}
              onPointerLeave={() => setActive(null)}
              onFocus={() => setActive(i)}
              onBlur={() => setActive(null)}
              aria-label={`${d.label}: ${formatINR(d.salesPaise)}, ${d.bills} ${d.bills === 1 ? "bill" : "bills"}`}
            >
              <span
                className="w-full max-w-9 rounded-t-[4px] bg-primary transition-[height,opacity] duration-700 ease-out motion-safe:animate-in motion-safe:slide-in-from-bottom-4 group-hover:opacity-80 group-focus-visible:ring-2 group-focus-visible:ring-ring"
                style={{ height: h, opacity: active === null || active === i ? 1 : 0.45, animationDelay: `${i * 50}ms` }}
              />
            </button>
          );
        })}
      </div>
      <div className="mt-1.5 flex gap-2">
        {days.map((d, i) => (
          <span key={d.date} className={`flex-1 text-center text-[11px] ${i === days.length - 1 ? "font-semibold text-foreground" : "text-muted-foreground"}`}>
            {d.label}
          </span>
        ))}
      </div>
      {active !== null && (
        <div
          className="pointer-events-none absolute -top-2 z-10 -translate-x-1/2 rounded-xl bg-foreground px-3 py-2 text-xs text-background shadow-lg"
          style={{ left: `${((active + 0.5) / days.length) * 100}%` }}
          role="status"
        >
          <p className="num text-sm font-bold">{formatINR(days[active].salesPaise)}</p>
          <p className="opacity-75">
            {days[active].label} · {days[active].bills} {days[active].bills === 1 ? "bill" : "bills"}
          </p>
        </div>
      )}
      <table className="sr-only">
        <caption>Sales in the last 7 days</caption>
        <thead>
          <tr>
            <th>Day</th>
            <th>Sales</th>
            <th>Bills</th>
          </tr>
        </thead>
        <tbody>
          {days.map((d) => (
            <tr key={d.date}>
              <td>{d.label}</td>
              <td>{formatINR(d.salesPaise)}</td>
              <td>{d.bills}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
