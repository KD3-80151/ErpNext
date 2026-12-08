"use client";

import { useActionState, useEffect, useState } from "react";
import { toast } from "sonner";
import { saveTodayRates } from "./actions";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { DERIVE_FACTORS, GOLD_FIELDS, SILVER_FIELDS, rateKey, unitText, type RateField } from "@/lib/rate-config";

type Props = {
  /** Today's saved rates as rupee strings, keyed "gold:24K". */
  initial: Record<string, string>;
  /** Most recent earlier rates, shown as placeholders to speed up typing. */
  lastKnown: Record<string, string>;
};

const k24 = rateKey("gold", "24K");
const k22 = rateKey("gold", "22K");
const k18 = rateKey("gold", "18K");

export function RateForm({ initial, lastKnown }: Props) {
  const [state, action, pending] = useActionState(saveTodayRates, undefined);
  const [values, setValues] = useState<Record<string, string>>(initial);
  // Start with auto-derive on only if 22K/18K are not already saved today.
  const [auto, setAuto] = useState(!initial[k22] && !initial[k18]);

  useEffect(() => {
    if (state?.saved) toast.success(`Saved ${state.saved} rate${state.saved > 1 ? "s" : ""} for today`);
  }, [state]);

  function setValue(key: string, v: string) {
    setValues((prev) => ({ ...prev, [key]: v }));
  }

  function onChange24(v: string) {
    setValues((prev) => {
      const next = { ...prev, [k24]: v };
      if (auto) {
        const n = parseFloat(v.replace(/,/g, ""));
        if (Number.isFinite(n) && n > 0) {
          next[k22] = String(Math.round(n * DERIVE_FACTORS["22K"]));
          next[k18] = String(Math.round(n * DERIVE_FACTORS["18K"]));
        } else {
          next[k22] = "";
          next[k18] = "";
        }
      }
      return next;
    });
  }

  function field(f: RateField) {
    const key = rateKey(f.metal, f.purity);
    const derived = auto && (key === k22 || key === k18);
    return (
      <div key={key} className="grid gap-1.5">
        <Label htmlFor={key}>
          {f.label} <span className="font-normal text-muted-foreground">₹ {unitText(f.metal)}</span>
          {derived && <span className="ml-1 text-xs font-normal text-amber-700">(auto, editable)</span>}
        </Label>
        <Input
          id={key}
          name={key}
          inputMode="decimal"
          autoComplete="off"
          className="num h-11 text-base"
          placeholder={lastKnown[key] ? `Last: ${lastKnown[key]}` : "Not set"}
          value={values[key] ?? ""}
          onChange={(e) => (key === k24 ? onChange24(e.target.value) : setValue(key, e.target.value))}
        />
      </div>
    );
  }

  return (
    <form action={action} className="flex flex-col gap-6">
      <section className="grid gap-4">
        <h3 className="text-sm font-semibold">Gold</h3>
        <div className="flex items-center gap-2">
          <Checkbox id="auto" checked={auto} onCheckedChange={(c) => setAuto(c === true)} />
          <Label htmlFor="auto" className="font-normal">
            Enter only 24K, auto-fill 22K (×0.916) and 18K (×0.75)
          </Label>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">{GOLD_FIELDS.map(field)}</div>
      </section>

      <section className="grid gap-4">
        <h3 className="text-sm font-semibold">Silver (₹ per kg)</h3>
        <div className="grid gap-4 sm:grid-cols-2">{SILVER_FIELDS.map(field)}</div>
      </section>

      {state?.error && <p className="text-sm text-destructive">{state.error}</p>}
      <Button type="submit" size="lg" disabled={pending} className="sm:w-fit">
        {pending ? "Saving…" : "Save today's rates"}
      </Button>
    </form>
  );
}
