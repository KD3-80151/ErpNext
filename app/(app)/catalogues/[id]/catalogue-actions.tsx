"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Copy, Download, ExternalLink, MessageCircle, Share2, Trash2 } from "lucide-react";
import { Button, buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { deleteCatalogue } from "../actions";

export function CatalogueShare({
  id,
  link,
  title,
  shareText,
  canDelete,
}: {
  id: string;
  link: string;
  title: string;
  shareText: string;
  canDelete: boolean;
}) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [deleting, startDelete] = useTransition();
  const btn = cn(buttonVariants({ variant: "outline" }), "h-11 justify-start");
  const pdfName = `${title.replace(/[^A-Za-z0-9 _-]/g, "").trim().replace(/\s+/g, "-") || "catalogue"}.pdf`;

  async function sharePdf() {
    setBusy(true);
    try {
      const res = await fetch(`/catalogues/${id}/pdf`);
      if (!res.ok) throw new Error();
      const file = new File([await res.blob()], pdfName, { type: "application/pdf" });
      if (navigator.canShare?.({ files: [file] })) await navigator.share({ files: [file], title, text: shareText });
      else {
        const a = document.createElement("a");
        a.href = URL.createObjectURL(file);
        a.download = pdfName;
        a.click();
        URL.revokeObjectURL(a.href);
        toast.info("Sharing files is not supported here, so the PDF was downloaded.");
      }
    } catch (err) {
      if (!(err instanceof DOMException && err.name === "AbortError")) toast.error("Could not make the PDF.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex flex-col gap-3">
      <div className="flex gap-2">
        <input readOnly value={link} aria-label="Catalogue link" className="h-11 min-w-0 flex-1 rounded-xl border bg-muted px-3 text-sm" onFocus={(e) => e.target.select()} />
        <Button
          variant="outline"
          className="h-11"
          onClick={async () => {
            await navigator.clipboard.writeText(link).catch(() => {});
            toast.success("Link copied");
          }}
        >
          <Copy /> Copy
        </Button>
      </div>
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
        <a href={`https://wa.me/?text=${encodeURIComponent(shareText)}`} target="_blank" rel="noreferrer" className={cn(buttonVariants(), "h-11 justify-start bg-[#1f8f4e] shadow-none hover:bg-[#1a7a43]")}>
          <MessageCircle /> WhatsApp
        </a>
        <Button
          variant="outline"
          className="h-11 justify-start"
          onClick={async () => {
            if (navigator.share) await navigator.share({ title, text: shareText }).catch(() => {});
            else {
              await navigator.clipboard.writeText(shareText).catch(() => {});
              toast.success("Link copied");
            }
          }}
        >
          <Share2 /> Share link
        </Button>
        <a href={link} target="_blank" rel="noreferrer" className={btn}>
          <ExternalLink /> Open
        </a>
        <a href={`/catalogues/${id}/pdf?download=1`} className={btn}>
          <Download /> PDF
        </a>
        <Button variant="outline" className="h-11 justify-start" onClick={sharePdf} disabled={busy}>
          <Share2 /> {busy ? "Making PDF…" : "Share PDF"}
        </Button>
        {canDelete && <Button
          variant="destructive"
          className="h-11 justify-start"
          disabled={deleting}
          onClick={() => {
            if (!confirm("Delete this catalogue? The link will stop working.")) return;
            startDelete(async () => {
              const res = await deleteCatalogue(id);
              if ("error" in res) toast.error(res.error);
              else {
                toast.success("Catalogue deleted");
                router.push("/catalogues");
              }
            });
          }}
        >
          <Trash2 /> Delete
        </Button>}
      </div>
    </div>
  );
}
