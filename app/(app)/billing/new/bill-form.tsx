"use client";

import { useEffect, useMemo, useRef, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import {
  Camera,
  Coins,
  PenLine,
  Plus,
  ScanBarcode,
  Search,
  TriangleAlert,
  UserPlus,
  UserRound,
  X,
} from "lucide-react";
import { AnimatedNumber } from "@/components/animated-number";
import { BarcodeScannerSheet } from "@/components/barcode-scanner";
import { useT } from "@/components/language";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { metalLabel, PAYMENT_MODES } from "@/lib/billing-config";
import { computeBill, type BillTotals } from "@/lib/calc/bill";
import { isInterState } from "@/lib/calc/gst";
import { INDIA_STATES } from "@/lib/india-states";
import { formatINR, rupeesToPaise } from "@/lib/money";
import { purityOptions, rateFor as rateForPurity, rateUnitLabel, rateUnitMg } from "@/lib/purity";
import { MAKING_TYPES, selectClass } from "@/lib/stock-config";
import { cn } from "@/lib/utils";
import { formatGrams, gramsToMg } from "@/lib/weight";
import { quickAddCustomer, saveBill, searchCustomersForBill, searchItemsForBill } from "../actions";
import type { BillCustomer, BillItemOption, BillPayload, OldGoldInputRow, PaymentInputRow } from "../types";

type MakingTypeValue = "per_gram" | "percent" | "fixed";

type Line = {
  key: string;
  item: BillItemOption | null;
  description: string;
  metal: "gold" | "silver";
  purity: string;
  grossWt: string;
  netWt: string;
  rate: string;
  makingType: MakingTypeValue;
  makingValue: string;
  stone: string;
  other: string;
};
type OldGoldRow = OldGoldInputRow & { key: string };
type PaymentRow = PaymentInputRow & { key: string };

export type BillFormInitial = {
  estimateId: string;
  estimateNo: string;
  customer: BillCustomer | null;
  lines: (
    | { item: BillItemOption; description: string; makingType: MakingTypeValue; makingValue: string; stone: string; other: string }
    | {
        item: null;
        description: string;
        metal: "gold" | "silver";
        purity: string;
        grossWt: string;
        netWt: string;
        makingType: MakingTypeValue;
        makingValue: string;
        stone: string;
        other: string;
      }
  )[];
  oldGold: OldGoldInputRow[];
  discountMode: "before_gst" | "after_gst";
  discount: string;
  notes: string;
};

let keySeq = 0;
const newKey = () => `k${++keySeq}`;

/** Typed rupees/percent → paise/basis points; empty or invalid → 0. */
const paise = (s: string) => (s.trim() ? (rupeesToPaise(s.trim()) ?? 0) : 0);
const mg = (s: string) => (s.trim() ? (gramsToMg(s.trim()) ?? 0) : 0);
const rupees = (p: number | undefined) => (p ? String(p / 100) : "");

/** Drops the React list key before sending a row to the server. */
function withoutKey<T extends { key: string }>(row: T): Omit<T, "key"> {
  const copy: Partial<T> = { ...row };
  delete copy.key;
  return copy as Omit<T, "key">;
}

export function BillForm({
  rates,
  gstPercent,
  shopState,
  initial,
  warning,
  customPurities,
}: {
  rates: Record<string, number>;
  customPurities: string[];
  gstPercent: string;
  shopState: string | null;
  isOwner: boolean;
  initial: BillFormInitial | null;
  warning: string | null;
}) {
  const t = useT();
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [type, setType] = useState<"tax_invoice" | "estimate">("tax_invoice");
  const [customer, setCustomer] = useState<BillCustomer | null>(initial?.customer ?? null);
  const rateFor = (metal: string, purity: string) => rupees(rateForPurity(rates, metal, purity));

  const [lines, setLines] = useState<Line[]>(() =>
    (initial?.lines ?? []).map((l) =>
      l.item
        ? {
            key: newKey(),
            item: l.item,
            description: l.description,
            metal: l.item.metal,
            purity: l.item.purity,
            grossWt: l.item.grossWt,
            netWt: l.item.netWt,
            rate: rateFor(l.item.metal, l.item.purity),
            makingType: l.makingType,
            makingValue: l.makingValue,
            stone: l.stone,
            other: l.other,
          }
        : { key: newKey(), ...l, rate: rateFor(l.metal, l.purity) },
    ),
  );
  const [oldGold, setOldGold] = useState<OldGoldRow[]>(() =>
    (initial?.oldGold ?? []).map((o) => ({ ...o, key: newKey() })),
  );
  const [discountMode, setDiscountMode] = useState<"before_gst" | "after_gst">(initial?.discountMode ?? "before_gst");
  const [discount, setDiscount] = useState(initial?.discount ?? "");
  const [pays, setPays] = useState<PaymentRow[]>([{ key: newKey(), mode: "cash", amount: "", reference: "" }]);
  const [notes, setNotes] = useState(initial?.notes ?? "");
  const [error, setError] = useState<string | null>(null);

  const isEstimate = type === "estimate";
  const gstBp = rupeesToPaise(gstPercent) ?? 300;
  const interState = !isEstimate && isInterState(shopState, customer?.state);

  const totals: BillTotals | null = useMemo(() => {
    try {
      return computeBill({
        type,
        lines: lines.map((l) => ({
          netWtMg: mg(l.netWt),
          ratePerGramPaise: paise(l.rate),
          rateUnitMg: rateUnitMg(l.metal),
          makingType: l.makingType,
          makingValue: paise(l.makingValue),
          stonePaise: paise(l.stone),
          otherPaise: paise(l.other),
        })),
        discountMode,
        discountPaise: paise(discount),
        oldGold: oldGold.map((o) => ({
          grossWtMg: mg(o.grossWt),
          lessBp: Math.min(paise(o.lessPct), 10000),
          ratePerGramPaise: paise(o.rate),
          rateUnitMg: rateUnitMg(o.metal),
        })),
        gstBp,
        interState,
      });
    } catch {
      return null;
    }
  }, [type, lines, discountMode, discount, oldGold, gstBp, interState]);

  const paid = isEstimate ? 0 : pays.reduce((s, p) => s + paise(p.amount), 0);
  const payable = totals?.payablePaise ?? 0;
  const balance = payable - paid;

  const updateLine = (key: string, patch: Partial<Line>) =>
    setLines((ls) => ls.map((l) => (l.key === key ? { ...l, ...patch } : l)));

  function addItem(item: BillItemOption): string | null {
    if (lines.some((l) => l.item?.id === item.id)) return `${item.tagNo} is already on this bill.`;
    setLines((ls) => [
      ...ls,
      {
        key: newKey(),
        item,
        description: item.description,
        metal: item.metal,
        purity: item.purity,
        grossWt: item.grossWt,
        netWt: item.netWt,
        rate: rateFor(item.metal, item.purity),
        makingType: item.makingType,
        makingValue: item.makingValue,
        stone: item.stone,
        other: item.other,
      },
    ]);
    toast.success(`Added ${item.tagNo}`);
    return null;
  }

  function addManualLine() {
    setLines((ls) => [
      ...ls,
      {
        key: newKey(),
        item: null,
        description: "",
        metal: "gold",
        purity: "22K",
        grossWt: "",
        netWt: "",
        rate: rateFor("gold", "22K"),
        makingType: "per_gram",
        makingValue: "",
        stone: "",
        other: "",
      },
    ]);
  }

  function submit() {
    setError(null);
    const payload: BillPayload = {
      type,
      customerId: customer?.id ?? null,
      discountMode,
      discount,
      lines: lines.map((l) => {
        const { item, ...rest } = withoutKey(l);
        return { ...rest, itemId: item?.id ?? null };
      }),
      oldGold: oldGold.map(withoutKey),
      payments: isEstimate ? [] : pays.map(withoutKey),
      notes,
      estimateId: initial?.estimateId ?? null,
    };
    startTransition(async () => {
      const res = await saveBill(payload);
      if ("error" in res) {
        setError(res.error);
        toast.error(res.error);
        return;
      }
      toast.success(`Saved ${res.invoiceNo}`);
      router.push(`/billing/${res.id}`);
    });
  }

  const missingRate = lines.some((l) => !paise(l.rate));

  return (
    <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_340px]">
      <div className="flex min-w-0 flex-col gap-4">
        {warning && <Notice>{warning}</Notice>}

        {!initial && (
          <Segmented
            value={type}
            onChange={setType}
            options={[
              { value: "tax_invoice", label: t("Tax invoice"), hint: `GST ${Number(gstPercent)}%` },
              { value: "estimate", label: t("Estimate"), hint: "No GST, items stay in stock" },
            ]}
          />
        )}

        <CustomerSection customer={customer} onChange={setCustomer} defaultState={shopState} />

        <Card>
          <CardHeader className="flex flex-row items-center justify-between gap-2">
            <CardTitle>{t("Items")}</CardTitle>
            <span className="text-sm text-muted-foreground">{lines.length ? `${lines.length} on bill` : ""}</span>
          </CardHeader>
          <CardContent className="flex flex-col gap-3">
            <ItemSearch onAdd={addItem} onManual={addManualLine} />
            {lines.length === 0 ? (
              <div className="rounded-xl border border-dashed p-6 text-center text-sm text-muted-foreground">
                Type a tag number, scan a tag, or add a manual item.
              </div>
            ) : (
              <ul className="flex flex-col gap-3">
                {lines.map((l, i) => (
                  <LineEditor
                    key={l.key}
                    line={l}
                    price={totals?.lines[i]?.lineTotalPaise}
                    onChange={(patch) => updateLine(l.key, patch)}
                    onRemove={() => setLines((ls) => ls.filter((x) => x.key !== l.key))}
                    rateFor={rateFor}
                    customPurities={customPurities}
                  />
                ))}
              </ul>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>{t("Discount")}</CardTitle>
          </CardHeader>
          <CardContent className="flex flex-col gap-3 sm:flex-row sm:items-end">
            <Segmented
              size="sm"
              value={discountMode}
              onChange={setDiscountMode}
              options={[
                { value: "before_gst", label: t("Before GST") },
                { value: "after_gst", label: t("Off final amount") },
              ]}
            />
            <div className="grid flex-1 gap-1.5">
              <Label htmlFor="discount">{t("Amount (₹)")}</Label>
              <Input
                id="discount"
                inputMode="decimal"
                placeholder="0"
                value={discount}
                onChange={(e) => setDiscount(e.target.value)}
                className="num"
              />
            </div>
          </CardContent>
          {discountMode === "after_gst" && paise(discount) > 0 && totals && totals.subtotalPaise > 0 && !isEstimate && (
            <p className="px-4 text-xs text-muted-foreground">
              The bill shows {formatINR(totals.discountPaise)} off before GST, so GST stays correct and the final amount
              drops by about {formatINR(paise(discount))}.
            </p>
          )}
        </Card>

        <OldGoldSection rows={oldGold} setRows={setOldGold} values={totals?.oldGold} customPurities={customPurities} />

        {!isEstimate && (
          <PaymentSection rows={pays} setRows={setPays} balance={balance} payable={payable} />
        )}

        <Card>
          <CardHeader>
            <CardTitle>{t("Notes")}</CardTitle>
          </CardHeader>
          <CardContent>
            <Textarea
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Optional, e.g. order details"
              maxLength={500}
            />
          </CardContent>
        </Card>

        {/* Room for the sticky total bar on phones. */}
        <div className="h-20 lg:hidden" />
      </div>

      {/* Totals: right column on large screens. */}
      <div className="hidden lg:sticky lg:top-6 lg:block">
        <Summary totals={totals} isEstimate={isEstimate} interState={interState} gstPercent={gstPercent} paid={paid} missingRate={missingRate} />
        <SaveArea
          error={error}
          pending={pending}
          onSave={submit}
          disabled={!lines.length || missingRate}
          label={t(isEstimate ? "Save estimate" : "Save bill")}
          className="mt-3"
        />
      </div>

      {/* Totals: full breakdown in the page, and a sticky bar, on phones and tablets. */}
      <div className="lg:hidden">
        <Summary totals={totals} isEstimate={isEstimate} interState={interState} gstPercent={gstPercent} paid={paid} missingRate={missingRate} />
        {error && <p className="mt-3 text-sm font-medium text-destructive">{error}</p>}
      </div>
      <div className="fixed inset-x-0 bottom-[calc(4rem+env(safe-area-inset-bottom))] z-30 border-t bg-card/95 px-4 py-2.5 backdrop-blur md:bottom-0 md:left-64 lg:hidden">
        <div className="mx-auto flex max-w-3xl items-center gap-3">
          <div className="min-w-0 flex-1">
            <p className="text-[11px] font-medium uppercase tracking-wide text-muted-foreground">
              {t(isEstimate ? "Estimate total" : "Customer pays")}
            </p>
            <p className="num truncate text-xl font-bold">
              <AnimatedNumber value={payable} duration={400} />
              {!isEstimate && paid > 0 && balance !== 0 && (
                <span className={cn("ml-2 text-xs font-medium", balance > 0 ? "text-amber-700" : "text-destructive")}>
                  {balance > 0 ? `Due ${formatINR(balance)}` : `Paid ${formatINR(-balance)} extra`}
                </span>
              )}
            </p>
          </div>
          <Button size="lg" onClick={submit} disabled={pending || !lines.length || missingRate} className="px-6">
            {t(pending ? "Saving…" : isEstimate ? "Save estimate" : "Save bill")}
          </Button>
        </div>
      </div>
    </div>
  );
}

// ---------- Pieces

function Notice({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex items-start gap-2 rounded-xl border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900">
      <TriangleAlert className="mt-0.5 size-4 shrink-0" />
      <div>{children}</div>
    </div>
  );
}

function Segmented<T extends string>({
  value,
  onChange,
  options,
  size = "default",
}: {
  value: T;
  onChange: (v: T) => void;
  options: { value: T; label: string; hint?: string }[];
  size?: "default" | "sm";
}) {
  return (
    <div role="radiogroup" className="grid auto-cols-fr grid-flow-col gap-1 rounded-2xl bg-secondary p-1">
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          role="radio"
          aria-checked={value === o.value}
          onClick={() => onChange(o.value)}
          className={cn(
            "rounded-xl px-3 text-center transition",
            size === "sm" ? "h-9 text-sm" : "py-2",
            value === o.value
              ? "bg-card font-semibold text-foreground shadow-sm ring-1 ring-border"
              : "text-muted-foreground hover:text-foreground",
          )}
        >
          <span className="block text-sm">{o.label}</span>
          {o.hint && size !== "sm" && <span className="block text-[11px] font-normal text-muted-foreground">{o.hint}</span>}
        </button>
      ))}
    </div>
  );
}

function useDebouncedSearch<T>(query: string, search: (q: string) => Promise<T[]>) {
  const [results, setResults] = useState<T[]>([]);
  const [loading, setLoading] = useState(false);
  useEffect(() => {
    const q = query.trim();
    let cancelled = false;
    const t = setTimeout(
      async () => {
        if (!q) {
          setResults([]);
          setLoading(false);
          return;
        }
        setLoading(true);
        try {
          const r = await search(q);
          if (!cancelled) setResults(r);
        } catch {
          if (!cancelled) setResults([]);
        } finally {
          if (!cancelled) setLoading(false);
        }
      },
      q ? 250 : 0,
    );
    return () => {
      cancelled = true;
      clearTimeout(t);
    };
  }, [query, search]);
  return { results, loading };
}

function CustomerSection({
  customer,
  onChange,
  defaultState,
}: {
  customer: BillCustomer | null;
  onChange: (c: BillCustomer | null) => void;
  defaultState: string | null;
}) {
  const t = useT();
  const [query, setQuery] = useState("");
  const [adding, setAdding] = useState(false);
  const { results, loading } = useDebouncedSearch(query, searchCustomersForBill);

  if (customer) {
    return (
      <Card size="sm">
        <CardContent className="flex items-center gap-3">
          <div className="flex size-10 shrink-0 items-center justify-center rounded-full bg-accent text-accent-foreground">
            <UserRound className="size-5" />
          </div>
          <div className="min-w-0 flex-1">
            <p className="truncate font-semibold">{customer.name}</p>
            <p className="num truncate text-sm text-muted-foreground">
              +91 {customer.phone}
              {customer.state ? ` · ${customer.state}` : ""}
            </p>
          </div>
          <Button variant="outline" onClick={() => onChange(null)}>
            Change
          </Button>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between gap-2">
        <CardTitle>{t("Customer")}</CardTitle>
        <span className="text-xs text-muted-foreground">{t("Optional if fully paid")}</span>
      </CardHeader>
      <CardContent className="flex flex-col gap-3">
        {adding ? (
          <QuickAddCustomer
            initialQuery={query}
            defaultState={defaultState}
            onCancel={() => setAdding(false)}
            onAdded={(c) => {
              onChange(c);
              setAdding(false);
              setQuery("");
            }}
          />
        ) : (
          <>
            <div className="flex gap-2">
              <div className="relative flex-1">
                <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Mobile number or name"
                  className="pl-9"
                  inputMode="search"
                  autoComplete="off"
                />
              </div>
              <Button variant="outline" onClick={() => setAdding(true)}>
                <UserPlus /> {t("New")}
              </Button>
            </div>
            {query.trim() && (
              <ul className="flex flex-col divide-y rounded-xl border">
                {results.map((c) => (
                  <li key={c.id}>
                    <button
                      type="button"
                      onClick={() => {
                        onChange(c);
                        setQuery("");
                      }}
                      className="flex w-full items-center justify-between gap-3 px-3 py-2.5 text-left hover:bg-muted"
                    >
                      <span className="truncate font-medium">{c.name}</span>
                      <span className="num shrink-0 text-sm text-muted-foreground">{c.phone}</span>
                    </button>
                  </li>
                ))}
                {!loading && results.length === 0 && (
                  <li className="flex items-center justify-between gap-2 px-3 py-2.5 text-sm text-muted-foreground">
                    No customer found.
                    <Button size="sm" variant="secondary" onClick={() => setAdding(true)}>
                      Add new
                    </Button>
                  </li>
                )}
                {loading && results.length === 0 && <li className="px-3 py-2.5 text-sm text-muted-foreground">Searching…</li>}
              </ul>
            )}
          </>
        )}
      </CardContent>
    </Card>
  );
}

function QuickAddCustomer({
  initialQuery,
  defaultState,
  onCancel,
  onAdded,
}: {
  initialQuery: string;
  defaultState: string | null;
  onCancel: () => void;
  onAdded: (c: BillCustomer) => void;
}) {
  const looksLikePhone = /^[\d\s+\-]+$/.test(initialQuery.trim());
  const [name, setName] = useState(looksLikePhone ? "" : initialQuery.trim());
  const [phone, setPhone] = useState(looksLikePhone ? initialQuery.trim() : "");
  const [state, setState] = useState(defaultState ?? "");
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  return (
    <div className="flex flex-col gap-3">
      <div className="grid gap-3 sm:grid-cols-3">
        <div className="grid gap-1.5">
          <Label htmlFor="qc-name">Name</Label>
          <Input id="qc-name" value={name} onChange={(e) => setName(e.target.value)} autoComplete="off" />
        </div>
        <div className="grid gap-1.5">
          <Label htmlFor="qc-phone">Mobile</Label>
          <Input id="qc-phone" value={phone} onChange={(e) => setPhone(e.target.value)} inputMode="tel" autoComplete="off" />
        </div>
        <div className="grid gap-1.5">
          <Label htmlFor="qc-state">State (for GST)</Label>
          <select id="qc-state" className={selectClass} value={state} onChange={(e) => setState(e.target.value)}>
            <option value="">Not known</option>
            {INDIA_STATES.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
        </div>
      </div>
      {error && <p className="text-sm text-destructive">{error}</p>}
      <div className="flex gap-2">
        <Button
          disabled={pending}
          onClick={() =>
            startTransition(async () => {
              const res = await quickAddCustomer({ name, phone, state });
              if ("error" in res) setError(res.error);
              else onAdded(res.customer);
            })
          }
        >
          {pending ? "Saving…" : "Save customer"}
        </Button>
        <Button variant="ghost" onClick={onCancel}>
          Cancel
        </Button>
      </div>
    </div>
  );
}

function ItemSearch({ onAdd, onManual }: { onAdd: (item: BillItemOption) => string | null; onManual: () => void }) {
  const t = useT();
  const [query, setQuery] = useState("");
  const [scanning, setScanning] = useState(false);
  const { results, loading } = useDebouncedSearch(query, searchItemsForBill);
  const inputRef = useRef<HTMLInputElement>(null);

  function pick(item: BillItemOption) {
    const problem = onAdd(item);
    if (problem) toast.error(problem);
    setQuery("");
    inputRef.current?.focus();
  }

  return (
    <div className="flex flex-col gap-2">
      <div className="flex gap-2">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            ref={inputRef}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key !== "Enter") return;
              e.preventDefault();
              const exact = results.find((r) => r.tagNo.toUpperCase() === query.trim().toUpperCase());
              if (exact) pick(exact);
              else if (results.length === 1) pick(results[0]);
            }}
            placeholder="Tag no., name or HUID"
            className="pl-9"
            autoComplete="off"
            autoCapitalize="characters"
          />
        </div>
        <Button variant="outline" onClick={() => setScanning(true)} aria-label="Scan tag">
          <ScanBarcode /> <span className="hidden sm:inline">{t("Scan")}</span>
        </Button>
        <Button variant="outline" onClick={onManual} aria-label="Add manual item">
          <PenLine /> <span className="hidden sm:inline">{t("Manual")}</span>
        </Button>
      </div>

      {query.trim() && (
        <ul className="flex max-h-80 flex-col divide-y overflow-y-auto rounded-xl border">
          {results.map((it) => (
            <li key={it.id}>
              <button
                type="button"
                onClick={() => pick(it)}
                className="flex w-full items-center gap-3 px-3 py-2 text-left hover:bg-muted"
              >
                <Thumb src={it.photo} />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-semibold">
                    {it.tagNo} · {it.description}
                  </span>
                  <span className="block truncate text-xs text-muted-foreground">
                    {metalLabel(it.metal)} {it.purity} · Net {formatGrams(it.netWt)}
                  </span>
                </span>
                <Plus className="size-5 shrink-0 text-primary" />
              </button>
            </li>
          ))}
          {!loading && results.length === 0 && (
            <li className="px-3 py-2.5 text-sm text-muted-foreground">No item in stock matches “{query.trim()}”.</li>
          )}
          {loading && results.length === 0 && <li className="px-3 py-2.5 text-sm text-muted-foreground">Searching…</li>}
        </ul>
      )}

      <BarcodeScannerSheet
        open={scanning}
        onOpenChange={setScanning}
        title="Scan tag to add"
        onCode={async (code) => {
          const found = await searchItemsForBill(code);
          const item = found.find((f) => f.tagNo.toUpperCase() === code.toUpperCase());
          if (!item) return `No item in stock with tag “${code}”.`;
          return onAdd(item);
        }}
      />
    </div>
  );
}

function Thumb({ src }: { src: string | null }) {
  return (
    <span className="flex size-11 shrink-0 items-center justify-center overflow-hidden rounded-lg bg-muted">
      {src ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={src} alt="" loading="lazy" className="size-full object-cover" />
      ) : (
        <Camera className="size-4 text-muted-foreground" />
      )}
    </span>
  );
}

function Field({
  label,
  className,
  ...props
}: { label: string; className?: string } & React.ComponentProps<typeof Input>) {
  return (
    <label className={cn("grid content-start gap-1", className)}>
      <span className="text-xs font-medium text-muted-foreground">{label}</span>
      <Input inputMode="decimal" autoComplete="off" className="num" {...props} />
    </label>
  );
}

function LineEditor({
  line,
  price,
  onChange,
  onRemove,
  rateFor,
  customPurities,
}: {
  line: Line;
  price: number | undefined;
  onChange: (patch: Partial<Line>) => void;
  onRemove: () => void;
  rateFor: (metal: string, purity: string) => string;
  customPurities: string[];
}) {
  const t = useT();
  const manual = !line.item;
  const makingLabel = line.makingType === "percent" ? "Making %" : line.makingType === "per_gram" ? "Making ₹/g" : "Making ₹";
  const noRate = !paise(line.rate);

  return (
    <li className="rounded-2xl border bg-card p-3 shadow-[0_1px_2px_oklch(0.3_0.04_40/0.04)] motion-safe:animate-in motion-safe:fade-in motion-safe:slide-in-from-top-2 motion-safe:duration-300">
      <div className="flex items-start gap-3">
        {line.item ? (
          <Thumb src={line.item.photo} />
        ) : (
          <span className="flex size-11 shrink-0 items-center justify-center rounded-lg bg-accent text-accent-foreground">
            <PenLine className="size-4" />
          </span>
        )}
        <div className="min-w-0 flex-1">
          {line.item ? (
            <>
              <p className="truncate text-sm font-semibold">
                {line.item.tagNo} · {line.description}
              </p>
              <p className="num truncate text-xs text-muted-foreground">
                {metalLabel(line.metal)} {line.purity} · Gross {formatGrams(line.grossWt)} · Net {formatGrams(line.netWt)}
                {line.item.huid ? ` · HUID ${line.item.huid}` : ""}
              </p>
            </>
          ) : (
            <Input
              value={line.description}
              onChange={(e) => onChange({ description: e.target.value })}
              placeholder="Description, e.g. Custom ring (order)"
              maxLength={120}
            />
          )}
        </div>
        <Button variant="ghost" size="icon" onClick={onRemove} aria-label="Remove line">
          <X />
        </Button>
      </div>

      {manual && (
        <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
          <label className="grid content-start gap-1">
            <span className="text-xs font-medium text-muted-foreground">Metal</span>
            <select
              className={selectClass}
              value={line.metal}
              onChange={(e) => {
                const metal = e.target.value as "gold" | "silver";
                const purity = metal === "gold" ? "22K" : "925";
                onChange({ metal, purity, rate: rateFor(metal, purity) || line.rate });
              }}
            >
              <option value="gold">Gold</option>
              <option value="silver">Silver</option>
            </select>
          </label>
          <label className="grid content-start gap-1">
            <span className="text-xs font-medium text-muted-foreground">Purity</span>
            <select
              className={selectClass}
              value={line.purity}
              onChange={(e) => onChange({ purity: e.target.value, rate: rateFor(line.metal, e.target.value) || line.rate })}
            >
              {purityOptions(line.metal, customPurities).map((p) => (
                <option key={p} value={p}>
                  {p}
                </option>
              ))}
            </select>
          </label>
          <Field label="Gross wt (g)" value={line.grossWt} onChange={(e) => onChange({ grossWt: e.target.value })} placeholder="Same as net" />
          <Field label="Net wt (g)" value={line.netWt} onChange={(e) => onChange({ netWt: e.target.value })} />
        </div>
      )}

      <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-5">
        <Field
          label={`Rate ₹/${rateUnitLabel(line.metal)}`}
          value={line.rate}
          onChange={(e) => onChange({ rate: e.target.value })}
          aria-invalid={noRate || undefined}
        />
        <label className="grid content-start gap-1">
          <span className="text-xs font-medium text-muted-foreground">{t("Making type")}</span>
          <select
            className={selectClass}
            value={line.makingType}
            onChange={(e) => onChange({ makingType: e.target.value as MakingTypeValue })}
          >
            {MAKING_TYPES.map((m) => (
              <option key={m.value} value={m.value}>
                {t(m.value === "per_gram" ? "Per gram" : m.value === "percent" ? "Percent" : "Fixed")}
              </option>
            ))}
          </select>
        </label>
        <Field label={makingLabel} value={line.makingValue} onChange={(e) => onChange({ makingValue: e.target.value })} placeholder="0" />
        <Field label="Stone ₹" value={line.stone} onChange={(e) => onChange({ stone: e.target.value })} placeholder="0" />
        <Field label="Other ₹" value={line.other} onChange={(e) => onChange({ other: e.target.value })} placeholder="0" />
      </div>

      <div className="mt-3 flex items-center justify-between gap-2 border-t pt-2.5">
        <span className={cn("text-xs", noRate ? "font-medium text-destructive" : "text-muted-foreground")}>
          {noRate ? `Enter today's ${line.metal} ${line.purity} rate` : t("Line total")}
        </span>
        <span className="num text-base font-bold">{formatINR(price ?? 0)}</span>
      </div>
    </li>
  );
}

function OldGoldSection({
  rows,
  setRows,
  values,
  customPurities,
}: {
  customPurities: string[];
  rows: OldGoldRow[];
  setRows: React.Dispatch<React.SetStateAction<OldGoldRow[]>>;
  values: BillTotals["oldGold"] | undefined;
}) {
  const t = useT();
  const update = (key: string, patch: Partial<OldGoldRow>) =>
    setRows((rs) => rs.map((r) => (r.key === key ? { ...r, ...patch } : r)));
  const add = () =>
    setRows((rs) => [
      ...rs,
      { key: newKey(), description: "", metal: "gold", purity: "22K", grossWt: "", lessPct: "", rate: "" },
    ]);

  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between gap-2">
        <CardTitle>{t("Old gold exchange")}</CardTitle>
        <Button variant="outline" size="sm" onClick={add}>
          <Coins /> {t("Add old gold")}
        </Button>
      </CardHeader>
      {rows.length > 0 && (
        <CardContent className="flex flex-col gap-3">
          {rows.map((r, i) => (
            <div key={r.key} className="rounded-2xl border p-3">
              <div className="flex items-center gap-2">
                <Input
                  value={r.description}
                  onChange={(e) => update(r.key, { description: e.target.value })}
                  placeholder="Description, e.g. old chain"
                  maxLength={120}
                />
                <Button
                  variant="ghost"
                  size="icon"
                  onClick={() => setRows((rs) => rs.filter((x) => x.key !== r.key))}
                  aria-label="Remove old gold"
                >
                  <X />
                </Button>
              </div>
              <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-5">
                <label className="grid content-start gap-1">
                  <span className="text-xs font-medium text-muted-foreground">Metal / purity</span>
                  <select
                    className={selectClass}
                    value={`${r.metal}:${r.purity}`}
                    onChange={(e) => {
                      const [metal, purity] = e.target.value.split(":") as ["gold" | "silver", string];
                      update(r.key, { metal, purity });
                    }}
                  >
                    {(["gold", "silver"] as const).flatMap((m) =>
                      purityOptions(m, customPurities).map((p) => (
                        <option key={`${m}:${p}`} value={`${m}:${p}`}>
                          {m === "gold" ? "Gold" : "Silver"} {p}
                        </option>
                      )),
                    )}
                  </select>
                </label>
                <Field label="Weight (g)" value={r.grossWt} onChange={(e) => update(r.key, { grossWt: e.target.value })} />
                <Field label="Less %" value={r.lessPct} onChange={(e) => update(r.key, { lessPct: e.target.value })} placeholder="0" />
                <Field label={`Buying rate ₹/${rateUnitLabel(r.metal)}`} value={r.rate} onChange={(e) => update(r.key, { rate: e.target.value })} />
                <div className="col-span-2 grid content-start gap-1 sm:col-span-1">
                  <span className="text-xs font-medium text-muted-foreground">Value</span>
                  <p className="num flex h-10 items-center justify-end rounded-xl bg-muted px-3 font-semibold">
                    − {formatINR(values?.[i]?.valuePaise ?? 0)}
                  </p>
                </div>
              </div>
              {values?.[i] && values[i].lessWtMg > 0 && (
                <p className="num mt-1.5 text-xs text-muted-foreground">
                  Net after less: {formatGrams(values[i].netWtMg / 1000)}
                </p>
              )}
            </div>
          ))}
        </CardContent>
      )}
    </Card>
  );
}

function PaymentSection({
  rows,
  setRows,
  balance,
  payable,
}: {
  rows: PaymentRow[];
  setRows: React.Dispatch<React.SetStateAction<PaymentRow[]>>;
  balance: number;
  payable: number;
}) {
  const t = useT();
  const update = (key: string, patch: Partial<PaymentRow>) =>
    setRows((rs) => rs.map((r) => (r.key === key ? { ...r, ...patch } : r)));

  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between gap-2">
        <CardTitle>{t("Payment")}</CardTitle>
        <Button
          variant="outline"
          size="sm"
          onClick={() => setRows((rs) => [...rs, { key: newKey(), mode: "upi", amount: "", reference: "" }])}
        >
          <Plus /> {t("Split payment")}
        </Button>
      </CardHeader>
      <CardContent className="flex flex-col gap-2">
        {rows.map((r) => {
          const fill = paise(r.amount) + balance;
          return (
            <div key={r.key} className="grid grid-cols-[110px_minmax(0,1fr)_auto] gap-2 sm:grid-cols-[130px_minmax(0,1fr)_minmax(0,1fr)_auto]">
              <select
                className={selectClass}
                value={r.mode}
                onChange={(e) => update(r.key, { mode: e.target.value as PaymentRow["mode"] })}
                aria-label="Payment mode"
              >
                {PAYMENT_MODES.map((m) => (
                  <option key={m.value} value={m.value}>
                    {m.label}
                  </option>
                ))}
              </select>
              <div className="relative">
                <Input
                  inputMode="decimal"
                  placeholder="Amount ₹"
                  value={r.amount}
                  onChange={(e) => update(r.key, { amount: e.target.value })}
                  className="num pr-14"
                  aria-label="Amount"
                />
                {balance > 0 && payable > 0 && (
                  <button
                    type="button"
                    onClick={() => update(r.key, { amount: String(fill / 100) })}
                    className="absolute top-1/2 right-1.5 -translate-y-1/2 rounded-lg bg-accent px-2 py-1 text-xs font-semibold text-accent-foreground"
                  >
                    Full
                  </button>
                )}
              </div>
              <Input
                placeholder="Ref / UTR (optional)"
                value={r.reference}
                onChange={(e) => update(r.key, { reference: e.target.value })}
                className="col-span-2 row-start-2 sm:col-span-1 sm:row-start-auto"
                maxLength={60}
              />
              <Button
                variant="ghost"
                size="icon"
                onClick={() => setRows((rs) => rs.filter((x) => x.key !== r.key))}
                aria-label="Remove payment"
                disabled={rows.length === 1}
              >
                <X />
              </Button>
            </div>
          );
        })}
        <div className="mt-1 flex items-center justify-between rounded-xl bg-muted px-3 py-2 text-sm">
          <span className="text-muted-foreground">{balance < 0 ? "Paid too much by" : t("Balance due")}</span>
          <span className={cn("num font-semibold", balance < 0 && "text-destructive")}>{formatINR(Math.abs(balance))}</span>
        </div>
      </CardContent>
    </Card>
  );
}

function Summary({
  totals,
  isEstimate,
  interState,
  gstPercent,
  paid,
  missingRate,
}: {
  totals: BillTotals | null;
  isEstimate: boolean;
  interState: boolean;
  gstPercent: string;
  paid: number;
  missingRate: boolean;
}) {
  const t = useT();
  if (!totals) {
    return (
      <Card>
        <CardContent className="text-sm text-destructive">A number on the bill is too large. Please check it.</CardContent>
      </Card>
    );
  }
  const half = Number(gstPercent) / 2;
  const row = (label: string, value: number, opts: { minus?: boolean; strong?: boolean } = {}) => (
    <div className={cn("flex items-center justify-between gap-3", opts.strong && "font-semibold")}>
      <span className={opts.strong ? "" : "text-muted-foreground"}>{label}</span>
      <span className="num">
        {opts.minus && value > 0 ? "− " : ""}
        {formatINR(value)}
      </span>
    </div>
  );

  return (
    <Card className="overflow-hidden">
      <CardHeader>
        <CardTitle>{t(isEstimate ? "Estimate summary" : "Bill summary")}</CardTitle>
      </CardHeader>
      <CardContent className="flex flex-col gap-2 text-sm">
        {row(t("Items total"), totals.subtotalPaise)}
        {totals.discountPaise > 0 && row(t("Discount"), totals.discountPaise, { minus: true })}
        {!isEstimate && (
          <>
            {row(t("Taxable value"), totals.taxablePaise, { strong: true })}
            {interState
              ? row(`IGST ${Number(gstPercent)}%`, totals.igstPaise)
              : (
                <>
                  {row(`CGST ${half}%`, totals.cgstPaise)}
                  {row(`SGST ${half}%`, totals.sgstPaise)}
                </>
              )}
            {row(t("Invoice total"), totals.invoiceTotalPaise, { strong: true })}
          </>
        )}
        {totals.oldGoldPaise > 0 && row(t("Old gold"), totals.oldGoldPaise, { minus: true })}
        {totals.roundOffPaise !== 0 && (
          <div className="flex items-center justify-between gap-3">
            <span className="text-muted-foreground">{t("Round off")}</span>
            <span className="num">
              {totals.roundOffPaise > 0 ? "+ " : "− "}
              {formatINR(Math.abs(totals.roundOffPaise))}
            </span>
          </div>
        )}
      </CardContent>
      <div className="mt-1 flex items-center justify-between gap-3 border-t bg-gold-soft px-4 py-3">
        <span className="font-semibold">{t(isEstimate ? "Estimate total" : "Customer pays")}</span>
        <span className="num text-2xl font-bold text-primary">
          <AnimatedNumber value={totals.payablePaise} duration={400} />
        </span>
      </div>
      {!isEstimate && paid > 0 && (
        <div className="flex flex-col gap-1 px-4 pt-3 text-sm">
          <div className="flex justify-between">
            <span className="text-muted-foreground">{t("Paid now")}</span>
            <span className="num">{formatINR(paid)}</span>
          </div>
          <div className="flex justify-between font-semibold">
            <span>{t("Balance due")}</span>
            <span className="num">{formatINR(Math.max(totals.payablePaise - paid, 0))}</span>
          </div>
        </div>
      )}
      {missingRate ? (
        <p className="px-4 pt-3 text-sm font-medium text-destructive">Enter the rate on every item to save.</p>
      ) : (
        totals.error &&
        totals.lines.length > 0 && <p className="px-4 pt-3 text-sm font-medium text-destructive">{totals.error}</p>
      )}
    </Card>
  );
}

function SaveArea({
  error,
  pending,
  onSave,
  disabled,
  label,
  className,
}: {
  error: string | null;
  pending: boolean;
  onSave: () => void;
  disabled: boolean;
  label: string;
  className?: string;
}) {
  return (
    <div className={cn("flex flex-col gap-2", className)}>
      {error && <p className="text-sm font-medium text-destructive">{error}</p>}
      <Button size="lg" className="h-12 w-full text-base" onClick={onSave} disabled={pending || disabled}>
        {pending ? "Saving…" : label}
      </Button>
      <p className="text-center text-xs text-muted-foreground">
        Bill date: today.{" "}
        <Link href="/rates" className="underline">
          Check today&apos;s rates
        </Link>
      </p>
    </div>
  );
}
