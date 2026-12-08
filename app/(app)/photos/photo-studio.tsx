"use client";

import { useCallback, useEffect, useMemo, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import {
  Camera,
  Download,
  ImageUp,
  Loader2,
  RotateCcw,
  RotateCw,
  Save,
  Search,
  Sparkles,
  Undo2,
  X,
} from "lucide-react";
import type { BillItemOption } from "@/app/(app)/billing/types";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { metalLabel } from "@/lib/billing-config";
import { EXPORT_SIZES, NO_ADJUSTMENTS, type Adjustments, type ExportSizeId } from "@/lib/photo/adjust";
import {
  buildSubject,
  canvasOf,
  compose,
  DEFAULT_LOOK,
  exportForStorage,
  openPhoto,
  removeBackgroundMask,
  scaled,
  toBlob,
  uploadPair,
  type Look,
} from "@/lib/photo/render";
import { PHOTO_BUCKET } from "@/lib/stock-config";
import { createClient } from "@/lib/supabase/client";
import { saveStudioPhoto, searchItemsForPhotos } from "./actions";
import { BackgroundPicker, LogoTextControls, SizePicker, Slider } from "./look-controls";

const MAX_SIDE = 2000; // working resolution for export
const PREVIEW_SIDE = 900; // faster working copy while editing

type Source = { full: HTMLCanvasElement; preview: HTMLCanvasElement; file: File };
type Masks = { full: HTMLCanvasElement; preview: HTMLCanvasElement };

export function PhotoStudio({
  shopId,
  logoUrl,
  initialItem,
}: {
  shopId: string;
  logoUrl: string | null;
  initialItem: BillItemOption | null;
}) {
  const router = useRouter();
  const [item, setItem] = useState<BillItemOption | null>(initialItem);
  const [source, setSource] = useState<Source | null>(null);
  const [masks, setMasks] = useState<Masks | null>(null);
  const [turns, setTurns] = useState(0);
  const [adj, setAdj] = useState<Adjustments>(NO_ADJUSTMENTS);
  const [size, setSize] = useState<ExportSizeId>("1080x1080");
  const [look, setLook] = useState<Look>({ ...DEFAULT_LOOK, watermark: Boolean(logoUrl) });
  const [logo, setLogo] = useState<ImageBitmap | null>(null);
  const [removal, setRemoval] = useState<{ busy: boolean; message: string; percent: number | null }>({
    busy: false,
    message: "",
    percent: null,
  });
  const [error, setError] = useState<string | null>(null);
  const [saving, startSaving] = useTransition();
  const previewRef = useRef<HTMLCanvasElement>(null);
  const cameraRef = useRef<HTMLInputElement>(null);
  const galleryRef = useRef<HTMLInputElement>(null);

  const frame = EXPORT_SIZES.find((s) => s.id === size)!;

  // Shop logo for the watermark (loaded once).
  useEffect(() => {
    if (!logoUrl) return;
    let cancelled = false;
    fetch(logoUrl)
      .then((r) => (r.ok ? r.blob() : Promise.reject()))
      .then((b) => createImageBitmap(b))
      .then((bmp) => !cancelled && setLogo(bmp))
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [logoUrl]);

  // Default text from the item.
  useEffect(() => {
    if (!item) return;
    setLook((l) => ({
      ...l,
      textValue: `${metalLabel(item.metal)} ${item.purity}${item.huid ? " · BIS Hallmark" : ""} · ${Number(item.netWt).toFixed(2)} g`,
    }));
  }, [item]);

  // Preview subject is recomputed only when the photo, rotation, adjustments or cut-out change.
  const previewSubject = useMemo(
    () => (source ? buildSubject(source.preview, masks?.preview ?? null, turns, adj) : null),
    [source, masks, turns, adj],
  );

  // Draw the preview.
  useEffect(() => {
    const c = previewRef.current;
    if (!c || !previewSubject) return;
    const w = 720;
    c.width = w;
    c.height = Math.round((w * frame.h) / frame.w);
    compose(c, previewSubject, Boolean(masks), look, logo);
  }, [previewSubject, masks, look, logo, frame]);

  async function openFile(file: File | undefined) {
    if (!file) return;
    setError(null);
    try {
      const full = await openPhoto(file, MAX_SIDE);
      setSource({ full, preview: scaled(full, PREVIEW_SIDE), file });
      setMasks(null);
      setTurns(0);
      setAdj(NO_ADJUSTMENTS);
      setLook((l) => ({ ...l, zoom: 1, offsetX: 0, offsetY: 0 }));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not open the photo.");
    }
  }

  async function removeBg() {
    if (!source) return;
    setError(null);
    setRemoval({ busy: true, message: "Starting…", percent: null });
    try {
      const full = await removeBackgroundMask(source.full, (message, percent) => setRemoval({ busy: true, message, percent }));
      setMasks({ full, preview: scaled(full, PREVIEW_SIDE) });
      setLook((l) => ({ ...l, zoom: 1, offsetX: 0, offsetY: 0 }));
      setRemoval({ busy: false, message: "", percent: null });
    } catch (err) {
      console.error(err);
      setRemoval({ busy: false, message: "", percent: null });
      setError("Could not remove the background. Check the internet connection (needed the first time) and try again.");
    }
  }

  /** Full-resolution final picture. */
  function renderFinal() {
    if (!source) throw new Error("No photo");
    const subject = buildSubject(source.full, masks?.full ?? null, turns, adj);
    const out = canvasOf(frame.w, frame.h);
    compose(out, subject, Boolean(masks), look, logo);
    return out;
  }

  async function download() {
    try {
      const blob = await toBlob(renderFinal(), "image/jpeg", 0.92);
      if (!blob) throw new Error();
      const a = document.createElement("a");
      a.href = URL.createObjectURL(blob);
      a.download = `${item?.tagNo ?? "photo"}-${frame.id}.jpg`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 2000);
    } catch {
      toast.error("Could not make the picture.");
    }
  }

  function save() {
    if (!source || !item) return;
    setError(null);
    startSaving(async () => {
      try {
        const supabase = createClient();
        const bucket = supabase.storage.from(PHOTO_BUCKET);
        // Original: the untouched photo, shrunk to the working size.
        const paths = await uploadPair(bucket, shopId, await exportForStorage(source.full), await exportForStorage(renderFinal()));
        const res = await saveStudioPhoto({
          itemId: item.id,
          originalUrl: bucket.getPublicUrl(paths[0]).data.publicUrl,
          processedUrl: bucket.getPublicUrl(paths[1]).data.publicUrl,
        });
        if ("error" in res) {
          await bucket.remove([...paths]);
          setError(res.error);
          return;
        }
        toast.success(`Saved to ${item.tagNo}. It is now the main photo.`);
        router.refresh();
      } catch (err) {
        setError(err instanceof Error ? err.message : "Could not save the photo.");
      }
    });
  }

  // Drag on the preview to move the photo; mouse wheel zooms.
  const drag = useRef<{ x: number; y: number } | null>(null);
  const onPointerDown = useCallback((e: React.PointerEvent<HTMLCanvasElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    drag.current = { x: e.clientX, y: e.clientY };
  }, []);
  const onPointerMove = useCallback((e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!drag.current) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const dx = (e.clientX - drag.current.x) / rect.width;
    const dy = (e.clientY - drag.current.y) / rect.height;
    drag.current = { x: e.clientX, y: e.clientY };
    setLook((l) => ({ ...l, offsetX: Math.max(-1, Math.min(1, l.offsetX + dx)), offsetY: Math.max(-1, Math.min(1, l.offsetY + dy)) }));
  }, []);
  const endDrag = useCallback(() => {
    drag.current = null;
  }, []);

  const slider = (label: string, value: number, min: number, max: number, onChange: (v: number) => void, step = 1) => (
    <Slider label={label} value={value} min={min} max={max} step={step} onChange={onChange} />
  );

  return (
    <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_360px]">
      <div className="flex min-w-0 flex-col gap-3">
        <ItemPicker item={item} onChange={setItem} />

        <input ref={cameraRef} type="file" accept="image/*" capture="environment" className="hidden" onChange={(e) => openFile(e.target.files?.[0])} />
        <input ref={galleryRef} type="file" accept="image/*" className="hidden" onChange={(e) => openFile(e.target.files?.[0])} />

        {!source ? (
          <div className="flex flex-col items-center gap-4 rounded-2xl border border-dashed bg-card p-8 text-center">
            <Camera className="size-10 text-muted-foreground" />
            <p className="max-w-sm text-sm text-muted-foreground">
              Take a photo of the piece on a plain surface in good light, or choose one from the gallery.
            </p>
            <div className="flex flex-wrap justify-center gap-2">
              <Button size="lg" onClick={() => cameraRef.current?.click()}>
                <Camera /> Take photo
              </Button>
              <Button size="lg" variant="outline" onClick={() => galleryRef.current?.click()}>
                <ImageUp /> Choose from gallery
              </Button>
            </div>
          </div>
        ) : (
          <div className="flex flex-col gap-2">
            <div className="relative overflow-hidden rounded-2xl border bg-[repeating-conic-gradient(#f1ece4_0_25%,#fff_0_50%)] bg-[length:20px_20px]">
              <canvas
                ref={previewRef}
                className="block w-full touch-none cursor-grab active:cursor-grabbing"
                onPointerDown={onPointerDown}
                onPointerMove={onPointerMove}
                onPointerUp={endDrag}
                onPointerCancel={endDrag}
                onWheel={(e) => setLook((l) => ({ ...l, zoom: Math.max(0.4, Math.min(4, l.zoom * (e.deltaY < 0 ? 1.06 : 0.94))) }))}
                aria-label="Photo preview. Drag to move."
              />
              {removal.busy && (
                <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-white/80 p-6 text-center backdrop-blur-sm">
                  <Loader2 className="size-8 animate-spin text-primary" />
                  <p className="text-sm font-medium">{removal.message}</p>
                  {removal.percent !== null && (
                    <div className="h-2 w-56 overflow-hidden rounded-full bg-muted">
                      <div className="h-full bg-primary transition-all" style={{ width: `${removal.percent}%` }} />
                    </div>
                  )}
                </div>
              )}
            </div>
            <p className="text-center text-xs text-muted-foreground">Drag the photo to move it. Use Zoom to crop.</p>
            <div className="flex flex-wrap gap-2">
              <Button variant="outline" onClick={() => setTurns((t) => t - 1)} aria-label="Rotate left">
                <RotateCcw /> Left
              </Button>
              <Button variant="outline" onClick={() => setTurns((t) => t + 1)} aria-label="Rotate right">
                <RotateCw /> Right
              </Button>
              <Button variant="outline" onClick={() => galleryRef.current?.click()}>
                <ImageUp /> Other photo
              </Button>
              <Button variant="outline" onClick={() => cameraRef.current?.click()}>
                <Camera /> Retake
              </Button>
            </div>
          </div>
        )}
        {error && <p className="rounded-xl bg-destructive/10 p-3 text-sm text-destructive">{error}</p>}
      </div>

      <div className="flex flex-col gap-4 lg:sticky lg:top-6">
        <Card>
          <CardHeader>
            <CardTitle>Background</CardTitle>
          </CardHeader>
          <CardContent className="flex flex-col gap-2">
            {masks ? (
              <Button variant="outline" onClick={() => setMasks(null)} disabled={!source}>
                <Undo2 /> Put background back
              </Button>
            ) : (
              <Button onClick={removeBg} disabled={!source || removal.busy}>
                <Sparkles /> {removal.busy ? "Working…" : "Remove background"}
              </Button>
            )}
            <p className="text-xs text-muted-foreground">Runs on this device. The first time it downloads the AI model (about 80 MB).</p>
            {masks && <BackgroundPicker look={look} setLook={setLook} />}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Adjust</CardTitle>
          </CardHeader>
          <CardContent className="flex flex-col gap-3">
            {slider("Zoom", Number(look.zoom.toFixed(2)), 0.4, 4, (v) => setLook((l) => ({ ...l, zoom: v })), 0.01)}
            {slider("Brightness", adj.brightness, -60, 60, (v) => setAdj((a) => ({ ...a, brightness: v })))}
            {slider("Contrast", adj.contrast, -60, 60, (v) => setAdj((a) => ({ ...a, contrast: v })))}
            {slider("Sharpen", adj.sharpen, 0, 100, (v) => setAdj((a) => ({ ...a, sharpen: v })))}
            <Button
              variant="ghost"
              size="sm"
              className="self-start"
              onClick={() => {
                setAdj(NO_ADJUSTMENTS);
                setLook((l) => ({ ...l, zoom: 1, offsetX: 0, offsetY: 0 }));
              }}
            >
              Reset
            </Button>
          </CardContent>
        </Card>

        <LogoTextControls look={look} setLook={setLook} hasLogo={Boolean(logoUrl)} />
        <SizePicker size={size} setSize={setSize} />

        <div className="flex flex-col gap-2">
          <Button size="lg" className="h-12" onClick={save} disabled={!source || !item || saving || removal.busy}>
            {saving ? <Loader2 className="animate-spin" /> : <Save />} {saving ? "Saving…" : item ? `Save to ${item.tagNo}` : "Choose an item to save"}
          </Button>
          <Button size="lg" variant="outline" onClick={download} disabled={!source || removal.busy}>
            <Download /> Download picture
          </Button>
        </div>
      </div>
    </div>
  );
}

export function ItemPicker({ item, onChange }: { item: BillItemOption | null; onChange: (i: BillItemOption | null) => void }) {
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<BillItemOption[]>([]);

  useEffect(() => {
    const q = query.trim();
    let cancelled = false;
    const t = setTimeout(async () => {
      const r = q ? await searchItemsForPhotos(q).catch(() => []) : [];
      if (!cancelled) setResults(r);
    }, q ? 250 : 0);
    return () => {
      cancelled = true;
      clearTimeout(t);
    };
  }, [query]);

  if (item) {
    return (
      <div className="flex items-center gap-3 rounded-2xl border bg-card p-3">
        <div className="min-w-0 flex-1">
          <p className="text-xs text-muted-foreground">Photo for</p>
          <p className="truncate font-semibold">
            {item.tagNo} · {item.description}
          </p>
          <p className="num text-xs text-muted-foreground">
            {metalLabel(item.metal)} {item.purity} · Net {Number(item.netWt).toFixed(3)} g
          </p>
        </div>
        <Button variant="ghost" size="icon" onClick={() => onChange(null)} aria-label="Choose another item">
          <X />
        </Button>
      </div>
    );
  }
  return (
    <div className="flex flex-col gap-2">
      <div className="relative">
        <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
        <Input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Which item? Tag no. or name"
          className="pl-9"
          autoComplete="off"
        />
      </div>
      {query.trim() && (
        <ul className="flex max-h-64 flex-col divide-y overflow-y-auto rounded-xl border bg-card">
          {results.map((r) => (
            <li key={r.id}>
              <button
                type="button"
                className="flex w-full items-center justify-between gap-2 px-3 py-2 text-left text-sm hover:bg-muted"
                onClick={() => {
                  onChange(r);
                  setQuery("");
                }}
              >
                <span className="truncate font-medium">
                  {r.tagNo} · {r.description}
                </span>
                <span className="shrink-0 text-xs text-muted-foreground">
                  {metalLabel(r.metal)} {r.purity}
                </span>
              </button>
            </li>
          ))}
          {results.length === 0 && <li className="px-3 py-2 text-sm text-muted-foreground">No item found.</li>}
        </ul>
      )}
    </div>
  );
}
