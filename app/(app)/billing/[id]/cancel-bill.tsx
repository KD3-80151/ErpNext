"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Ban } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { cancelBill } from "../actions";

export function CancelBillButton({ id, isInvoice }: { id: string; isInvoice: boolean }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  return (
    <>
      <Button variant="destructive" size="lg" onClick={() => setOpen(true)}>
        <Ban /> Cancel bill
      </Button>
      <Sheet open={open} onOpenChange={setOpen}>
        <SheetContent side="bottom" className="mx-auto max-w-lg rounded-t-3xl pb-[calc(1rem+env(safe-area-inset-bottom))]">
          <SheetHeader>
            <SheetTitle>Cancel this bill?</SheetTitle>
            <SheetDescription>
              {isInvoice
                ? "The items on it go back into stock. The bill number is kept and shown as cancelled. This cannot be undone."
                : "The estimate is marked cancelled. This cannot be undone."}
            </SheetDescription>
          </SheetHeader>
          <div className="flex flex-col gap-3 px-4">
            <label className="grid gap-1.5 text-sm font-medium">
              Reason
              <Input
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                placeholder="e.g. Customer returned the item"
                maxLength={200}
                autoFocus
              />
            </label>
            {error && <p className="text-sm text-destructive">{error}</p>}
            <div className="flex gap-2">
              <Button
                variant="destructive"
                size="lg"
                className="flex-1"
                disabled={pending || !reason.trim()}
                onClick={() =>
                  startTransition(async () => {
                    const res = await cancelBill(id, reason);
                    if ("error" in res) {
                      setError(res.error);
                      return;
                    }
                    toast.success("Bill cancelled");
                    setOpen(false);
                    router.refresh();
                  })
                }
              >
                {pending ? "Cancelling…" : "Yes, cancel bill"}
              </Button>
              <Button variant="outline" size="lg" onClick={() => setOpen(false)}>
                Keep
              </Button>
            </div>
          </div>
        </SheetContent>
      </Sheet>
    </>
  );
}
