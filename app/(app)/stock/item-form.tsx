"use client";

import { useEffect, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Camera } from "lucide-react";
import { saveItem } from "./actions";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { compressImage } from "@/lib/image";
import { purityOptions } from "@/lib/purity";
import { MAKING_TYPES, METALS, PHOTO_BUCKET, STATUSES, selectClass } from "@/lib/stock-config";
import { createClient } from "@/lib/supabase/client";
import { gramsToMg, mgToGrams } from "@/lib/weight";

export type ItemFormValues = {
  name: string;
  categoryId: string;
  metal: "gold" | "silver";
  purity: string;
  grossWt: string;
  stoneWt: string;
  huid: string;
  makingType: string;
  makingValue: string;
  stoneCharges: string;
  otherCharges: string;
  status: string;
  supplier: string;
  purchaseCost: string;
  notes: string;
};

type Props = {
  shopId: string;
  isOwner: boolean;
  itemId: string | null;
  initial: ItemFormValues;
  photoUrl: string | null;
  categories: { id: string; name: string }[];
  /** The shop's own gold purities, like "60%". */
  customPurities: string[];
};

export function ItemForm({ shopId, isOwner, itemId, initial, photoUrl, categories, customPurities }: Props) {
  const router = useRouter();
  const [values, setValues] = useState(initial);
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  // Free the temporary preview image when it changes.
  useEffect(
    () => () => {
      if (preview) URL.revokeObjectURL(preview);
    },
    [preview],
  );

  const set = (key: keyof ItemFormValues) => (e: { target: { value: string } }) =>
    setValues((v) => ({ ...v, [key]: e.target.value }));

  const gross = gramsToMg(values.grossWt);
  const stone = values.stoneWt ? gramsToMg(values.stoneWt) : 0;
  const net = gross !== null && stone !== null && gross > stone ? mgToGrams(gross - stone) : "";

  function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    const formData = new FormData();
    for (const [k, v] of Object.entries(values)) formData.set(k, v);

    startTransition(async () => {
      const supabase = createClient();
      let uploadedPath: string | null = null;
      try {
        if (file) {
          const { blob, type, ext } = await compressImage(file, { maxSide: 1600, maxBytes: 300 * 1024 });
          const path = `${shopId}/${crypto.randomUUID()}.${ext}`;
          const { error: upErr } = await supabase.storage
            .from(PHOTO_BUCKET)
            .upload(path, blob, { contentType: type, cacheControl: "31536000" });
          if (upErr) throw new Error(`Photo upload failed: ${upErr.message}`);
          uploadedPath = path;
          formData.set("photoUrl", supabase.storage.from(PHOTO_BUCKET).getPublicUrl(path).data.publicUrl);
        }

        const res = await saveItem(itemId, formData);
        if ("error" in res) {
          if (uploadedPath) await supabase.storage.from(PHOTO_BUCKET).remove([uploadedPath]);
          setError(res.error);
          return;
        }

        const old = res.oldPhotoUrls.map((u) => u.split(`/${PHOTO_BUCKET}/`)[1]).filter(Boolean);
        if (old.length) await supabase.storage.from(PHOTO_BUCKET).remove(old);

        toast.success(itemId ? `${res.tagNo} saved` : `Added ${res.tagNo}`);
        router.push("/stock");
      } catch (err) {
        setError(err instanceof Error ? err.message : "Could not save. Please try again.");
      }
    });
  }

  function input(key: keyof ItemFormValues, label: string, props: React.ComponentProps<"input"> = {}) {
    return (
      <div className="grid content-start gap-1.5">
        <Label htmlFor={key}>{label}</Label>
        <Input id={key} className="h-10" value={values[key]} onChange={set(key)} autoComplete="off" {...props} />
      </div>
    );
  }

  const shownPhoto = preview ?? photoUrl;
  const makingLabel =
    values.makingType === "percent"
      ? "Making (%)"
      : values.makingType === "per_gram"
        ? "Making (₹ per gram)"
        : "Making (₹)";

  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-4">
      <Card>
        <CardHeader>
          <CardTitle>Photo</CardTitle>
        </CardHeader>
        <CardContent className="flex items-center gap-4">
          <div className="flex size-28 shrink-0 items-center justify-center overflow-hidden rounded-lg border bg-muted/40">
            {shownPhoto ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={shownPhoto} alt="Item" className="size-full object-cover" />
            ) : (
              <Camera className="size-8 text-muted-foreground" />
            )}
          </div>
          <label className={buttonVariants({ variant: "outline" }) + " cursor-pointer"}>
            {shownPhoto ? "Change photo" : "Add photo"}
            <input
              type="file"
              accept="image/*"
              className="sr-only"
              onChange={(e) => {
                const f = e.target.files?.[0] ?? null;
                setFile(f);
                setPreview(f ? URL.createObjectURL(f) : null);
              }}
            />
          </label>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Item</CardTitle>
        </CardHeader>
        <CardContent className="grid gap-4 sm:grid-cols-2">
          <div className="grid content-start gap-1.5">
            <Label htmlFor="categoryId">Category</Label>
            <select
              id="categoryId"
              className={selectClass}
              value={values.categoryId}
              onChange={set("categoryId")}
              required
            >
              <option value="">Select…</option>
              {categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>
          {input("name", "Name / design (optional)")}
          <div className="grid content-start gap-1.5">
            <Label htmlFor="metal">Metal</Label>
            <select
              id="metal"
              className={selectClass}
              value={values.metal}
              onChange={(e) => {
                const metal = e.target.value as "gold" | "silver";
                setValues((v) => ({ ...v, metal, purity: metal === "gold" ? "22K" : "925" }));
              }}
            >
              {METALS.map((m) => (
                <option key={m.value} value={m.value}>
                  {m.label}
                </option>
              ))}
            </select>
          </div>
          <div className="grid content-start gap-1.5">
            <Label htmlFor="purity">Purity</Label>
            <select id="purity" className={selectClass} value={values.purity} onChange={set("purity")}>
              {[...new Set([...purityOptions(values.metal, customPurities), values.purity])].map((p) => (
                <option key={p} value={p}>
                  {p}
                </option>
              ))}
            </select>
          </div>
          {input("huid", "HUID (optional)", { maxLength: 6, className: "h-10 uppercase" })}
          {itemId && (
            <div className="grid content-start gap-1.5">
              <Label htmlFor="status">Status</Label>
              <select id="status" className={selectClass} value={values.status} onChange={set("status")}>
                {STATUSES.map((s) => (
                  <option key={s.value} value={s.value}>
                    {s.label}
                  </option>
                ))}
              </select>
            </div>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Weight (grams)</CardTitle>
        </CardHeader>
        <CardContent className="grid grid-cols-3 gap-3">
          {input("grossWt", "Gross", { inputMode: "decimal", required: true })}
          {input("stoneWt", "Stone", { inputMode: "decimal", placeholder: "0" })}
          <div className="grid content-start gap-1.5">
            <Label htmlFor="netWt">Net (auto)</Label>
            <Input id="netWt" className="h-10 bg-muted font-semibold" value={net} readOnly tabIndex={-1} />
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Charges</CardTitle>
        </CardHeader>
        <CardContent className="grid gap-4 sm:grid-cols-2">
          <div className="grid content-start gap-1.5">
            <Label htmlFor="makingType">Making charge type</Label>
            <select id="makingType" className={selectClass} value={values.makingType} onChange={set("makingType")}>
              {MAKING_TYPES.map((m) => (
                <option key={m.value} value={m.value}>
                  {m.label}
                </option>
              ))}
            </select>
          </div>
          {input("makingValue", makingLabel, { inputMode: "decimal", placeholder: "0" })}
          {input("stoneCharges", "Stone charges (₹)", { inputMode: "decimal", placeholder: "0" })}
          {input("otherCharges", "Other charges (₹)", { inputMode: "decimal", placeholder: "0" })}
          {isOwner && input("purchaseCost", "Purchase cost (₹, owner only)", { inputMode: "decimal" })}
          {input("supplier", "Supplier (optional)")}
          <div className="grid gap-1.5 sm:col-span-2">
            <Label htmlFor="notes">Notes</Label>
            <Textarea id="notes" rows={2} value={values.notes} onChange={set("notes")} />
          </div>
        </CardContent>
      </Card>

      {error && <p className="text-sm text-destructive">{error}</p>}
      <div className="flex gap-2">
        <Button type="submit" size="lg" disabled={pending} className="flex-1 sm:flex-none">
          {pending ? "Saving…" : itemId ? "Save changes" : "Add item"}
        </Button>
        <Link href="/stock" className={buttonVariants({ variant: "outline", size: "lg" })}>
          Cancel
        </Link>
      </div>
    </form>
  );
}
