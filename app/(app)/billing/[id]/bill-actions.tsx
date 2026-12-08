"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Download, IndianRupee, MessageCircle, Printer, ReceiptText, Share2 } from "lucide-react";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { PAYMENT_MODES } from "@/lib/billing-config";
import { formatINR } from "@/lib/money";
import { selectClass } from "@/lib/stock-config";
import { cn } from "@/lib/utils";
import { recordPayment } from "../actions";

/** Print, download, share and WhatsApp buttons for a saved bill. */
export function BillShareActions({
  id,
  fileName,
  whatsappHref,
}: {
  id: string;
  fileName: string;
  whatsappHref: string;
}) {
  const [sharing, setSharing] = useState(false);
  const pdf = (size: "a4" | "thermal", download = false) => `/billing/${id}/pdf?size=${size}${download ? "&download=1" : ""}`;

  async function sharePdf() {
    setSharing(true);
    try {
      const res = await fetch(pdf("a4"));
      if (!res.ok) throw new Error("pdf");
      const file = new File([await res.blob()], fileName, { type: "application/pdf" });
      if (navigator.canShare?.({ files: [file] })) {
        await navigator.share({ files: [file], title: fileName });
      } else {
        // Laptops usually cannot share files: download instead.
        const a = document.createElement("a");
        a.href = URL.createObjectURL(file);
        a.download = fileName;
        a.click();
        URL.revokeObjectURL(a.href);
        toast.info("Sharing files is not supported here, so the PDF was downloaded.");
      }
    } catch (err) {
      if (!(err instanceof DOMException && err.name === "AbortError")) toast.error("Could not share the PDF.");
    } finally {
      setSharing(false);
    }
  }

  const btn = cn(buttonVariants({ variant: "outline" }), "h-11 justify-start");
  return (
    <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
      <a href={pdf("a4")} target="_blank" rel="noreferrer" className={btn}>
        <Printer /> Print A4
      </a>
      <a href={pdf("thermal")} target="_blank" rel="noreferrer" className={btn}>
        <ReceiptText /> 80 mm receipt
      </a>
      <a href={pdf("a4", true)} className={btn}>
        <Download /> Download PDF
      </a>
      <Button variant="outline" className="h-11 justify-start" onClick={sharePdf} disabled={sharing}>
        <Share2 /> {sharing ? "Preparing…" : "Share PDF"}
      </Button>
      <a
        href={whatsappHref}
        target="_blank"
        rel="noreferrer"
        className={cn(buttonVariants(), "col-span-2 h-11 justify-start bg-[#1f8f4e] shadow-none hover:bg-[#1a7a43] sm:col-span-1")}
      >
        <MessageCircle /> WhatsApp
      </a>
    </div>
  );
}

export function RecordPaymentButton({ id, balancePaise }: { id: string; balancePaise: number }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [mode, setMode] = useState<"cash" | "upi" | "card" | "bank">("cash");
  const [amount, setAmount] = useState(String(balancePaise / 100));
  const [reference, setReference] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  return (
    <>
      <Button size="lg" onClick={() => setOpen(true)}>
        <IndianRupee /> Record payment
      </Button>
      <Sheet open={open} onOpenChange={setOpen}>
        <SheetContent side="bottom" className="mx-auto max-w-lg rounded-t-3xl pb-[calc(1rem+env(safe-area-inset-bottom))]">
          <SheetHeader>
            <SheetTitle>Record payment</SheetTitle>
            <SheetDescription>Balance due: {formatINR(balancePaise)}</SheetDescription>
          </SheetHeader>
          <div className="flex flex-col gap-3 px-4">
            <div className="grid grid-cols-[130px_1fr] gap-2">
              <select className={selectClass} value={mode} onChange={(e) => setMode(e.target.value as typeof mode)} aria-label="Payment mode">
                {PAYMENT_MODES.map((m) => (
                  <option key={m.value} value={m.value}>
                    {m.label}
                  </option>
                ))}
              </select>
              <Input inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} aria-label="Amount received" className="num" />
            </div>
            <Input placeholder="Ref / UTR (optional)" value={reference} onChange={(e) => setReference(e.target.value)} maxLength={60} />
            {error && <p className="text-sm text-destructive">{error}</p>}
            <Button
              size="lg"
              disabled={pending}
              onClick={() =>
                startTransition(async () => {
                  const res = await recordPayment({ invoiceId: id, mode, amount, reference });
                  if ("error" in res) {
                    setError(res.error);
                    return;
                  }
                  toast.success("Payment saved");
                  setOpen(false);
                  router.refresh();
                })
              }
            >
              {pending ? "Saving…" : "Save payment"}
            </Button>
          </div>
        </SheetContent>
      </Sheet>
    </>
  );
}
