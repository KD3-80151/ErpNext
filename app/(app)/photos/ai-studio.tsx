"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Loader2, RefreshCw, Save, Sparkles, Trash2 } from "lucide-react";
import type { BillItemOption } from "@/app/(app)/billing/types";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { cn } from "@/lib/utils";
import { discardAiPhoto, generateAiPhoto, saveAiPhoto } from "./ai-actions";
import { ItemPicker } from "./photo-studio";

type Style = "on_model" | "hand" | "lifestyle";
const STYLES: { id: Style; label: string; hint: string }[] = [
  { id: "on_model", label: "On a model", hint: "Necklace, earrings, mangalsutra, pendant" },
  { id: "hand", label: "On a hand", hint: "Ring, bangle, bracelet" },
  { id: "lifestyle", label: "Lifestyle", hint: "In a velvet jewellery box" },
];

export function AiStudio({ initialItem, left: initialLeft, dailyLimit, problem, testMode }: {
  initialItem: BillItemOption | null;
  left: number;
  dailyLimit: number;
  problem: string | null;
  testMode: boolean;
}) {
  const router = useRouter();
  const [item, setItem] = useState<BillItemOption | null>(initialItem);
  const [style, setStyle] = useState<Style>("on_model");
  const [result, setResult] = useState<{ url: string; path: string; sourceUrl: string } | null>(null);
  const [accurate, setAccurate] = useState(false);
  const [left, setLeft] = useState(initialLeft);
  const [error, setError] = useState<string | null>(null);
  const [busy, start] = useTransition();

  function generate() {
    if (!item) return;
    setError(null);
    start(async () => {
      if (result) await discardAiPhoto(result.path);
      setResult(null);
      setAccurate(false);
      const res = await generateAiPhoto(item.id, style);
      if ("error" in res) {
        setError(res.error);
        return;
      }
      setResult(res);
      setLeft(res.left);
    });
  }

  if (problem) {
    return <p className="rounded-2xl border bg-card p-6 text-sm text-muted-foreground">AI photos are switched on but not set up yet: {problem}</p>;
  }

  return (
    <div className="flex flex-col gap-4">
      {testMode && (
        <p className="rounded-xl bg-amber-50 p-3 text-sm text-amber-900">
          Test mode: pictures are made on this computer, not by AI. Add a Gemini key to make real ones.
        </p>
      )}
      <ItemPicker
        item={item}
        onChange={(i) => {
          setItem(i);
          setResult(null);
          setAccurate(false);
        }}
      />
      {item && !item.photo && <p className="text-sm text-amber-700">This item has no photo yet. Take or edit one in “One photo” first.</p>}

      <div className="grid gap-2 sm:grid-cols-3" role="radiogroup" aria-label="Style">
        {STYLES.map((s) => (
          <button
            key={s.id}
            type="button"
            role="radio"
            aria-checked={style === s.id}
            onClick={() => setStyle(s.id)}
            className={cn("rounded-2xl border bg-card p-3 text-left", style === s.id ? "border-primary ring-2 ring-primary/30" : "")}
          >
            <span className="block font-semibold">{s.label}</span>
            <span className="block text-xs text-muted-foreground">{s.hint}</span>
          </button>
        ))}
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <Button size="lg" onClick={generate} disabled={!item?.photo || busy || left <= 0}>
          {busy ? <Loader2 className="animate-spin" /> : result ? <RefreshCw /> : <Sparkles />}
          {busy ? "Making the picture… (up to a minute)" : result ? "Try again" : "Make AI photo"}
        </Button>
        <span className="text-sm text-muted-foreground" role="status">
          {left} of {dailyLimit} left today
        </span>
      </div>
      {error && <p className="rounded-xl bg-destructive/10 p-3 text-sm text-destructive">{error}</p>}

      {result && item && (
        <Card>
          <CardHeader>
            <CardTitle>Check it against the real piece</CardTitle>
          </CardHeader>
          <CardContent className="flex flex-col gap-4">
            <div className="grid grid-cols-2 gap-3">
              {[
                ["Original", result.sourceUrl],
                ["AI photo", result.url],
              ].map(([label, url]) => (
                <figure key={label} className="overflow-hidden rounded-xl border bg-white">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={url} alt={label} className="aspect-square w-full object-contain" />
                  <figcaption className="border-t px-2 py-1.5 text-center text-xs font-medium">{label}</figcaption>
                </figure>
              ))}
            </div>
            <label className="flex items-start gap-2 rounded-xl border border-amber-300 bg-amber-50 p-3 text-sm text-amber-950">
              <input type="checkbox" className="mt-0.5 size-5 accent-[var(--primary)]" checked={accurate} onChange={(e) => setAccurate(e.target.checked)} />
              <span>
                <span className="font-semibold">Design looks accurate.</span> I checked that the AI did not change the design, stones,
                shape or colour of this piece. (Customers will buy based on this picture.)
              </span>
            </label>
            <div className="flex flex-wrap gap-2">
              <Button
                size="lg"
                disabled={!accurate || busy}
                onClick={() =>
                  start(async () => {
                    const res = await saveAiPhoto({ itemId: item.id, path: result.path, accurate });
                    if ("error" in res) setError(res.error);
                    else {
                      toast.success(`Saved to ${item.tagNo} as its main photo`);
                      setResult(null);
                      setAccurate(false);
                      router.refresh();
                    }
                  })
                }
              >
                <Save /> Save as main photo
              </Button>
              <Button
                size="lg"
                variant="outline"
                disabled={busy}
                onClick={() =>
                  start(async () => {
                    await discardAiPhoto(result.path);
                    setResult(null);
                    setAccurate(false);
                  })
                }
              >
                <Trash2 /> Discard
              </Button>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
