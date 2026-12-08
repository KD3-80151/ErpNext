"use client";

import { useRef, useState, useTransition } from "react";
import { toast } from "sonner";
import { compressImage } from "@/lib/image";
import { createClient } from "@/lib/supabase/client";
import { Button } from "@/components/ui/button";
import { removeLogoUrl, saveLogoUrl } from "./actions";

export function LogoUploader({ shopId, logoUrl }: { shopId: string; logoUrl: string | null }) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [, startTransition] = useTransition();

  async function onFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    if (!file.type.startsWith("image/")) return toast.error("Please choose an image file.");
    if (file.size > 10 * 1024 * 1024) return toast.error("Image is too large (max 10 MB).");

    setBusy(true);
    try {
      const { blob, type, ext } = await compressImage(file, { maxSide: 600, maxBytes: 200 * 1024 });
      const supabase = createClient();
      const path = `${shopId}/logo-${Date.now()}.${ext}`;
      const { error } = await supabase.storage
        .from("shop-assets")
        .upload(path, blob, { contentType: type, cacheControl: "31536000" });
      if (error) throw new Error(error.message);

      const { data } = supabase.storage.from("shop-assets").getPublicUrl(path);
      const res = await saveLogoUrl(data.publicUrl);
      if (res.error) throw new Error(res.error);

      // Best effort: delete the previous logo file.
      if (logoUrl) {
        const old = logoUrl.split("/shop-assets/")[1];
        if (old) await supabase.storage.from("shop-assets").remove([old]);
      }
      toast.success("Logo updated");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Upload failed");
    } finally {
      setBusy(false);
    }
  }

  function onRemove() {
    startTransition(async () => {
      const res = await removeLogoUrl();
      if (res.error) {
        toast.error(res.error);
        return;
      }
      if (logoUrl) {
        const old = logoUrl.split("/shop-assets/")[1];
        if (old) await createClient().storage.from("shop-assets").remove([old]);
      }
      toast.success("Logo removed");
    });
  }

  return (
    <div className="flex items-center gap-4">
      <div className="flex size-24 shrink-0 items-center justify-center overflow-hidden rounded-lg border bg-muted/40">
        {logoUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={logoUrl} alt="Shop logo" className="max-h-full max-w-full object-contain" />
        ) : (
          <span className="px-2 text-center text-xs text-muted-foreground">No logo</span>
        )}
      </div>
      <div className="flex flex-col gap-2">
        <input ref={inputRef} type="file" accept="image/*" className="hidden" onChange={onFile} />
        <Button type="button" variant="outline" disabled={busy} onClick={() => inputRef.current?.click()}>
          {busy ? "Uploading…" : logoUrl ? "Change logo" : "Upload logo"}
        </Button>
        {logoUrl && (
          <Button type="button" variant="ghost" size="sm" disabled={busy} onClick={onRemove}>
            Remove
          </Button>
        )}
      </div>
    </div>
  );
}
