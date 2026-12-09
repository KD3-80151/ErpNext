"use client";

import { useState } from "react";
import { Check } from "lucide-react";
import { PLANS, PRICE_NOTE } from "@/lib/site-config";
import { cn } from "@/lib/utils";

const inr = (n: number) => new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 }).format(n);

export function Pricing() {
  const [yearly, setYearly] = useState(true);
  return (
    <div className="flex flex-col items-center gap-8">
      <div role="radiogroup" aria-label="Billing period" className="inline-flex rounded-full bg-white/70 p-1 ring-1 ring-border">
        {[
          [false, "Monthly"],
          [true, "Yearly · save 20%"],
        ].map(([v, label]) => (
          <button
            key={String(v)}
            role="radio"
            aria-checked={yearly === v}
            onClick={() => setYearly(v as boolean)}
            className={cn(
              "rounded-full px-5 py-2 text-sm font-semibold transition-all duration-300",
              yearly === v ? "bg-primary text-primary-foreground shadow-md" : "text-muted-foreground hover:text-foreground",
            )}
          >
            {label as string}
          </button>
        ))}
      </div>

      <div className="grid w-full gap-5 md:grid-cols-3">
        {PLANS.map((p) => (
          <div
            key={p.id}
            className={cn(
              "group relative flex flex-col rounded-3xl border bg-card p-6 transition-all duration-300 hover:-translate-y-1 hover:shadow-xl",
              p.highlight && "border-primary shadow-lg shadow-primary/10 ring-2 ring-primary md:-translate-y-2 md:hover:-translate-y-3",
            )}
          >
            {p.highlight && (
              <span className="absolute -top-3 left-1/2 -translate-x-1/2 rounded-full bg-gold px-3 py-1 text-xs font-bold text-[#3b2a0c] shadow">
                Most popular
              </span>
            )}
            <p className="text-lg font-bold">{p.name}</p>
            <p className="text-sm text-muted-foreground">{p.tagline}</p>
            <p className="mt-5 flex items-end gap-1">
              <span key={String(yearly)} className="num animate-in fade-in slide-in-from-bottom-2 text-4xl font-extrabold tracking-tight duration-300">
                {inr(yearly ? p.yearly : p.monthly)}
              </span>
              <span className="pb-1 text-sm text-muted-foreground">/ month</span>
            </p>
            <p className="h-5 text-xs text-muted-foreground">{yearly ? `${inr(p.yearly * 12)} billed yearly` : "billed monthly"}</p>
            <ul className="mt-5 flex flex-1 flex-col gap-2.5 text-sm">
              {p.features.map((f) => (
                <li key={f} className="flex gap-2">
                  <Check className="mt-0.5 size-4 shrink-0 text-success" /> {f}
                </li>
              ))}
            </ul>
            <a
              href={`/?plan=${p.id}#enquiry`}
              className={cn(
                "mt-6 flex h-11 items-center justify-center rounded-xl font-semibold transition-all active:scale-[0.98]",
                p.highlight ? "bg-primary text-primary-foreground hover:bg-primary/90" : "border bg-background hover:bg-muted",
              )}
            >
              Choose {p.name}
            </a>
          </div>
        ))}
      </div>
      <p className="text-center text-xs text-muted-foreground">{PRICE_NOTE}</p>
    </div>
  );
}
