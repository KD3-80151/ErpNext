"use client";

import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Camera, CheckSquare, Search, Square } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { metalLabel } from "@/lib/billing-config";
import { selectClass } from "@/lib/stock-config";
import { cn } from "@/lib/utils";
import { createCatalogue } from "../actions";

type StockRow = {
  id: string;
  tagNo: string;
  name: string | null;
  categoryId: string;
  category: string;
  metal: string;
  purity: string;
  netWt: string;
  photo: string | null;
};

export function CatalogueForm({ stock, categories }: { stock: StockRow[]; categories: { id: string; name: string }[] }) {
  const router = useRouter();
  const [title, setTitle] = useState("");
  const [note, setNote] = useState("");
  const [showPrice, setShowPrice] = useState(false);
  const [expiresOn, setExpiresOn] = useState("");
  const [q, setQ] = useState("");
  const [category, setCategory] = useState("");
  const [metal, setMetal] = useState("");
  const [purity, setPurity] = useState("");
  const [minWt, setMinWt] = useState("");
  const [maxWt, setMaxWt] = useState("");
  const [onlyPhotos, setOnlyPhotos] = useState(false);
  const [selected, setSelected] = useState<string[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  const purities = useMemo(() => [...new Set(stock.map((s) => s.purity))].sort(), [stock]);
  const filtered = useMemo(() => {
    const text = q.trim().toLowerCase();
    const lo = Number(minWt) || 0;
    const hi = Number(maxWt) || Infinity;
    return stock.filter(
      (s) =>
        (!text || `${s.tagNo} ${s.name ?? ""} ${s.category}`.toLowerCase().includes(text)) &&
        (!category || s.categoryId === category) &&
        (!metal || s.metal === metal) &&
        (!purity || s.purity === purity) &&
        Number(s.netWt) >= lo &&
        Number(s.netWt) <= hi &&
        (!onlyPhotos || s.photo),
    );
  }, [stock, q, category, metal, purity, minWt, maxWt, onlyPhotos]);

  const chosen = new Set(selected);
  const toggle = (id: string) => setSelected((s) => (s.includes(id) ? s.filter((x) => x !== id) : [...s, id]));
  const allFilteredChosen = filtered.length > 0 && filtered.every((s) => chosen.has(s.id));

  function save() {
    setError(null);
    startTransition(async () => {
      const res = await createCatalogue({ title, note, showPrice, expiresOn, itemIds: selected });
      if ("error" in res) {
        setError(res.error);
        return;
      }
      toast.success("Catalogue ready to share");
      router.push(`/catalogues/${res.id}`);
    });
  }

  return (
    <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_340px]">
      <div className="flex min-w-0 flex-col gap-3">
        <div className="flex flex-col gap-2 rounded-2xl border bg-card p-3">
          <div className="relative">
            <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search tag no., name, category" className="pl-9" />
          </div>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
            <select className={selectClass} value={category} onChange={(e) => setCategory(e.target.value)} aria-label="Category">
              <option value="">All categories</option>
              {categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
            <select className={selectClass} value={metal} onChange={(e) => setMetal(e.target.value)} aria-label="Metal">
              <option value="">All metals</option>
              <option value="gold">Gold</option>
              <option value="silver">Silver</option>
            </select>
            <select className={selectClass} value={purity} onChange={(e) => setPurity(e.target.value)} aria-label="Purity">
              <option value="">All purities</option>
              {purities.map((p) => (
                <option key={p} value={p}>
                  {p}
                </option>
              ))}
            </select>
            <Input inputMode="decimal" placeholder="Min net wt (g)" value={minWt} onChange={(e) => setMinWt(e.target.value)} />
            <Input inputMode="decimal" placeholder="Max net wt (g)" value={maxWt} onChange={(e) => setMaxWt(e.target.value)} />
            <label className="flex items-center gap-2 text-sm">
              <input type="checkbox" className="size-5 accent-[var(--primary)]" checked={onlyPhotos} onChange={(e) => setOnlyPhotos(e.target.checked)} />
              Only with photos
            </label>
          </div>
        </div>

        <div className="flex items-center justify-between gap-2">
          <p className="text-sm text-muted-foreground">
            {filtered.length} in stock shown · <span className="font-semibold text-foreground">{selected.length} chosen</span>
          </p>
          <Button
            variant="outline"
            size="sm"
            disabled={!filtered.length}
            onClick={() =>
              setSelected((s) =>
                allFilteredChosen ? s.filter((id) => !filtered.some((f) => f.id === id)) : [...new Set([...s, ...filtered.map((f) => f.id)])],
              )
            }
          >
            {allFilteredChosen ? <Square /> : <CheckSquare />} {allFilteredChosen ? "Unselect shown" : "Select all shown"}
          </Button>
        </div>

        {stock.length === 0 ? (
          <p className="rounded-2xl border border-dashed p-8 text-center text-sm text-muted-foreground">No items in stock.</p>
        ) : (
          <ul className="grid grid-cols-2 gap-2 sm:grid-cols-3 xl:grid-cols-4">
            {filtered.map((s) => {
              const on = chosen.has(s.id);
              return (
                <li key={s.id}>
                  <button
                    type="button"
                    onClick={() => toggle(s.id)}
                    aria-pressed={on}
                    className={cn(
                      "relative flex w-full flex-col overflow-hidden rounded-2xl border bg-card text-left transition",
                      on ? "border-primary ring-2 ring-primary/30" : "hover:border-primary/30",
                    )}
                  >
                    <span className="flex aspect-square w-full items-center justify-center bg-muted">
                      {s.photo ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={s.photo} alt="" loading="lazy" className="size-full object-cover" />
                      ) : (
                        <Camera className="size-6 text-muted-foreground" />
                      )}
                    </span>
                    <span className="p-2">
                      <span className="block truncate text-sm font-semibold">
                        {s.tagNo} · {s.name || s.category}
                      </span>
                      <span className="num block text-xs text-muted-foreground">
                        {metalLabel(s.metal)} {s.purity} · {Number(s.netWt).toFixed(3)} g
                      </span>
                    </span>
                    <span
                      className={cn(
                        "absolute top-2 right-2 flex size-6 items-center justify-center rounded-full border-2 text-xs font-bold",
                        on ? "border-primary bg-primary text-primary-foreground" : "border-white bg-black/20",
                      )}
                    >
                      {on ? selected.indexOf(s.id) + 1 : ""}
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </div>

      <Card className="lg:sticky lg:top-6">
        <CardHeader>
          <CardTitle>Catalogue details</CardTitle>
        </CardHeader>
        <CardContent className="flex flex-col gap-3">
          <div className="grid gap-1.5">
            <Label htmlFor="cat-title">Name</Label>
            <Input id="cat-title" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="e.g. Wedding collection" maxLength={100} />
          </div>
          <div className="grid gap-1.5">
            <Label htmlFor="cat-note">Message for customers (optional)</Label>
            <Input id="cat-note" value={note} onChange={(e) => setNote(e.target.value)} placeholder="e.g. Visit us for the best making charges" maxLength={300} />
          </div>
          <label className="flex items-start gap-2 text-sm">
            <input type="checkbox" className="mt-0.5 size-5 accent-[var(--primary)]" checked={showPrice} onChange={(e) => setShowPrice(e.target.checked)} />
            <span>
              Show prices
              <span className="block text-xs text-muted-foreground">Worked out from today&apos;s rates each day, including GST.</span>
            </span>
          </label>
          <div className="grid gap-1.5">
            <Label htmlFor="cat-exp">Link stops working after (optional)</Label>
            <Input id="cat-exp" type="date" value={expiresOn} onChange={(e) => setExpiresOn(e.target.value)} />
          </div>
          {error && <p className="text-sm text-destructive">{error}</p>}
          <Button size="lg" className="h-12" onClick={save} disabled={pending || !selected.length}>
            {pending ? "Creating…" : `Create catalogue (${selected.length})`}
          </Button>
          <p className="text-xs text-muted-foreground">Items are shown in the order you tick them. Sold items drop out automatically.</p>
        </CardContent>
      </Card>
    </div>
  );
}
