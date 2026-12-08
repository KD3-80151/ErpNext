"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { CheckCircle2, Download, ImageUp, Loader2, Play, Save, TriangleAlert, X } from "lucide-react";
import type { BillItemOption } from "@/app/(app)/billing/types";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { metalLabel } from "@/lib/billing-config";
import { EXPORT_SIZES, NO_ADJUSTMENTS, type ExportSizeId } from "@/lib/photo/adjust";
import {
  buildSubject,
  canvasOf,
  compose,
  DEFAULT_LOOK,
  exportForStorage,
  openPhoto,
  removeBackgroundMask,
  toBlob,
  uploadPair,
  type Look,
} from "@/lib/photo/render";
import { PHOTO_BUCKET } from "@/lib/stock-config";
import { createClient } from "@/lib/supabase/client";
import { cn } from "@/lib/utils";
import { saveStudioPhoto, searchItemsForPhotos } from "./actions";
import { BackgroundPicker, LogoTextControls, SizePicker } from "./look-controls";
import { ItemPicker } from "./photo-studio";

const MAX_FILES = 20;
const WORK_SIDE = 1600; // a little smaller than single mode, to stay light on phones

type Row = {
  key: string;
  file: File;
  item: BillItemOption | null;
  status: "waiting" | "working" | "done" | "saved" | "error";
  message?: string;
  /** Kept as compressed files (not canvases) so 20 photos do not fill the phone's memory. */
  original?: Blob;
  mask?: Blob;
  result?: Blob;
  previewUrl?: string;
};

let seq = 0;
/** Tag numbers a file name may carry: the whole name (e.g. "T00012.jpg") or a T-number inside it ("ring T00012 front.jpg"). */
const tagsInName = (name: string) => {
  const stem = name.replace(/\.[^.]+$/, "").trim().toUpperCase();
  const inside = /\b(T\d{3,6})\b/i.exec(name)?.[1]?.toUpperCase();
  return [...new Set([stem, inside].filter((t): t is string => Boolean(t) && t!.length <= 30))];
};
const itemText = (i: BillItemOption | null) =>
  i ? `${metalLabel(i.metal)} ${i.purity}${i.huid ? " · BIS Hallmark" : ""} · ${Number(i.netWt).toFixed(2)} g` : "";

async function blobToCanvas(blob: Blob) {
  const bmp = await createImageBitmap(blob);
  const c = canvasOf(bmp.width, bmp.height);
  c.getContext("2d")!.drawImage(bmp, 0, 0);
  bmp.close();
  return c;
}

export function BatchStudio({ shopId, logoUrl }: { shopId: string; logoUrl: string | null }) {
  const router = useRouter();
  const [rows, setRows] = useState<Row[]>([]);
  const [removeBg, setRemoveBg] = useState(true);
  const [look, setLook] = useState<Look>({ ...DEFAULT_LOOK, watermark: Boolean(logoUrl) });
  const [size, setSize] = useState<ExportSizeId>("1080x1080");
  const [logo, setLogo] = useState<ImageBitmap | null>(null);
  const [running, setRunning] = useState<null | "process" | "save">(null);
  const [progress, setProgress] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);
  const rowsRef = useRef(rows);
  rowsRef.current = rows;

  useEffect(() => {
    if (!logoUrl) return;
    fetch(logoUrl)
      .then((r) => (r.ok ? r.blob() : Promise.reject()))
      .then((b) => createImageBitmap(b))
      .then(setLogo)
      .catch(() => {});
  }, [logoUrl]);

  // Free preview images when leaving the page.
  useEffect(() => () => rowsRef.current.forEach((r) => r.previewUrl && URL.revokeObjectURL(r.previewUrl)), []);

  const update = (key: string, patch: Partial<Row>) => setRows((rs) => rs.map((r) => (r.key === key ? { ...r, ...patch } : r)));

  async function addFiles(list: FileList | null) {
    if (!list) return;
    const files = [...list].slice(0, Math.max(0, MAX_FILES - rows.length));
    if (list.length > files.length) toast.info(`Up to ${MAX_FILES} photos at a time.`);
    const added: Row[] = files.map((file) => ({ key: `r${++seq}`, file, item: null, status: "waiting" }));
    setRows((rs) => [...rs, ...added]);
    // Photos named after a tag (e.g. T00012.jpg) find their item automatically.
    for (const r of added) {
      for (const tag of tagsInName(r.file.name)) {
        const found = await searchItemsForPhotos(tag).catch(() => []);
        const item = found.find((f) => f.tagNo.toUpperCase() === tag);
        if (item) {
          update(r.key, { item });
          break;
        }
      }
    }
  }

  async function processAll() {
    setRunning("process");
    const frame = EXPORT_SIZES.find((s) => s.id === size)!;
    const todo = rowsRef.current.filter((r) => r.status !== "saved");
    let n = 0;
    for (const r of todo) {
      n++;
      update(r.key, { status: "working", message: undefined });
      setProgress(`Photo ${n} of ${todo.length}`);
      try {
        // Reuse the earlier cut-out when only the look changed.
        const source = r.original ? await blobToCanvas(r.original) : await openPhoto(r.file, WORK_SIDE);
        const original = r.original ?? (await exportForStorage(source));
        let mask: HTMLCanvasElement | null = null;
        let maskBlob = r.mask;
        if (removeBg) {
          if (maskBlob) mask = await blobToCanvas(maskBlob);
          else {
            mask = await removeBackgroundMask(source, (m, p) => setProgress(`Photo ${n} of ${todo.length}: ${m}${p !== null ? ` ${p}%` : ""}`));
            maskBlob = (await toBlob(mask, "image/png", 1)) ?? undefined;
          }
        }
        const subject = buildSubject(source, mask, 0, NO_ADJUSTMENTS);
        const out = canvasOf(frame.w, frame.h);
        compose(out, subject, Boolean(mask), { ...look, textValue: itemText(r.item) }, logo);
        const result = await exportForStorage(out);
        const current = rowsRef.current.find((x) => x.key === r.key);
        if (current?.previewUrl) URL.revokeObjectURL(current.previewUrl);
        update(r.key, { status: "done", original, mask: maskBlob, result, previewUrl: URL.createObjectURL(result) });
      } catch (err) {
        update(r.key, { status: "error", message: err instanceof Error ? err.message : "Could not process this photo." });
      }
    }
    setProgress("");
    setRunning(null);
  }

  async function saveAll() {
    setRunning("save");
    const bucket = createClient().storage.from(PHOTO_BUCKET);
    let saved = 0;
    for (const r of rowsRef.current) {
      if (r.status !== "done" || !r.item || !r.original || !r.result) continue;
      setProgress(`Saving ${r.item.tagNo}…`);
      try {
        const paths = await uploadPair(bucket, shopId, r.original, r.result);
        const res = await saveStudioPhoto({
          itemId: r.item.id,
          originalUrl: bucket.getPublicUrl(paths[0]).data.publicUrl,
          processedUrl: bucket.getPublicUrl(paths[1]).data.publicUrl,
        });
        if ("error" in res) {
          await bucket.remove([...paths]);
          throw new Error(res.error);
        }
        update(r.key, { status: "saved", message: undefined });
        saved++;
      } catch (err) {
        update(r.key, { status: "error", message: err instanceof Error ? err.message : "Could not save." });
      }
    }
    setProgress("");
    setRunning(null);
    if (saved) {
      toast.success(`Saved ${saved} photo${saved > 1 ? "s" : ""}. Each is now its item's main photo.`);
      router.refresh();
    }
  }

  function downloadAll() {
    rowsRef.current.forEach((r, i) => {
      if (!r.result) return;
      setTimeout(() => {
        const a = document.createElement("a");
        a.href = URL.createObjectURL(r.result!);
        a.download = `${r.item?.tagNo ?? r.file.name.replace(/\.[^.]+$/, "")}-${size}.${r.result!.type === "image/webp" ? "webp" : "jpg"}`;
        a.click();
        setTimeout(() => URL.revokeObjectURL(a.href), 2000);
      }, i * 400);
    });
  }

  const processed = rows.filter((r) => r.status === "done" || r.status === "saved").length;
  const readyToSave = rows.filter((r) => r.status === "done" && r.item).length;
  const missingItem = rows.filter((r) => r.status === "done" && !r.item).length;

  return (
    <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_360px]">
      <div className="flex min-w-0 flex-col gap-3">
        <input ref={inputRef} type="file" accept="image/*" multiple className="hidden" onChange={(e) => addFiles(e.target.files)} />
        <div className="flex flex-col items-center gap-3 rounded-2xl border border-dashed bg-card p-6 text-center">
          <p className="max-w-md text-sm text-muted-foreground">
            Choose up to {MAX_FILES} photos. The same background, size and logo are applied to all. Name photos after the tag
            (e.g. <span className="font-mono">T00012.jpg</span>) and they match their item by themselves.
          </p>
          <Button size="lg" variant="outline" onClick={() => inputRef.current?.click()} disabled={Boolean(running) || rows.length >= MAX_FILES}>
            <ImageUp /> Choose photos
          </Button>
        </div>

        {progress && (
          <p role="status" className="flex items-center gap-2 rounded-xl bg-accent px-3 py-2 text-sm text-accent-foreground">
            <Loader2 className="size-4 animate-spin" /> {progress}
          </p>
        )}

        {rows.length > 0 && (
          <ul className="grid gap-3 sm:grid-cols-2">
            {rows.map((r) => (
              <li key={r.key} className="flex flex-col gap-2 rounded-2xl border bg-card p-3">
                <div className="flex items-start gap-3">
                  <div className="flex size-24 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-muted">
                    {r.previewUrl ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={r.previewUrl} alt="" className="size-full object-cover" />
                    ) : r.status === "working" ? (
                      <Loader2 className="size-6 animate-spin text-muted-foreground" />
                    ) : (
                      <ImageUp className="size-6 text-muted-foreground" />
                    )}
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium">{r.file.name}</p>
                    <p
                      className={cn(
                        "mt-0.5 flex items-center gap-1 text-xs",
                        r.status === "error" ? "text-destructive" : r.status === "saved" ? "text-success" : "text-muted-foreground",
                      )}
                    >
                      {r.status === "saved" && <CheckCircle2 className="size-3.5" />}
                      {r.status === "error" && <TriangleAlert className="size-3.5" />}
                      {r.message ??
                        { waiting: "Waiting", working: "Working…", done: "Ready", saved: "Saved", error: "Problem" }[r.status]}
                    </p>
                  </div>
                  <Button
                    variant="ghost"
                    size="icon"
                    aria-label={`Remove ${r.file.name}`}
                    disabled={Boolean(running)}
                    onClick={() => {
                      if (r.previewUrl) URL.revokeObjectURL(r.previewUrl);
                      setRows((rs) => rs.filter((x) => x.key !== r.key));
                    }}
                  >
                    <X />
                  </Button>
                </div>
                {r.status !== "saved" && <ItemPicker item={r.item} onChange={(item) => update(r.key, { item })} />}
              </li>
            ))}
          </ul>
        )}
      </div>

      <div className="flex flex-col gap-4 lg:sticky lg:top-6">
        <Card>
          <CardHeader>
            <CardTitle>Background</CardTitle>
          </CardHeader>
          <CardContent className="flex flex-col gap-3 text-sm">
            <label className="flex items-center gap-2">
              <input type="checkbox" className="size-5 accent-[var(--primary)]" checked={removeBg} onChange={(e) => setRemoveBg(e.target.checked)} />
              Remove background
            </label>
            {removeBg && <BackgroundPicker look={look} setLook={setLook} />}
          </CardContent>
        </Card>
        <LogoTextControls look={look} setLook={setLook} hasLogo={Boolean(logoUrl)} textHint="Item details on photo (purity, weight)" />
        <SizePicker size={size} setSize={setSize} />

        <div className="flex flex-col gap-2">
          <Button size="lg" className="h-12" onClick={processAll} disabled={!rows.length || Boolean(running)}>
            {running === "process" ? <Loader2 className="animate-spin" /> : <Play />}
            {processed ? "Apply settings again" : `Process ${rows.length || ""} photo${rows.length === 1 ? "" : "s"}`}
          </Button>
          <Button size="lg" variant="outline" onClick={saveAll} disabled={!readyToSave || Boolean(running)}>
            {running === "save" ? <Loader2 className="animate-spin" /> : <Save />} Save {readyToSave || ""} to items
          </Button>
          <Button size="lg" variant="outline" onClick={downloadAll} disabled={!processed || Boolean(running)}>
            <Download /> Download all
          </Button>
          {missingItem > 0 && (
            <p className="text-xs text-amber-700">
              {missingItem} photo{missingItem > 1 ? "s have" : " has"} no item chosen and will not be saved.
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
