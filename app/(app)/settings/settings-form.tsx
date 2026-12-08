"use client";

import { useActionState, useEffect } from "react";
import { toast } from "sonner";
import { saveSettings } from "./actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { keepValuesOnSubmit } from "@/lib/form";
import { Textarea } from "@/components/ui/textarea";
import { INDIA_STATES } from "@/lib/india-states";

type Props = {
  readOnly: boolean;
  shop: {
    name: string;
    address: string | null;
    phone: string | null;
    gstin: string | null;
    state: string | null;
    invoicePrefix: string;
    gstPercent: string;
  };
};

export function SettingsForm({ shop, readOnly }: Props) {
  const [state, action, pending] = useActionState(saveSettings, undefined);

  useEffect(() => {
    if (state?.saved) toast.success("Settings saved");
  }, [state]);

  return (
    <form action={action} onSubmit={keepValuesOnSubmit(action)} className="flex flex-col gap-4">
      <fieldset disabled={readOnly} className="flex flex-col gap-4">
        <div className="grid gap-1.5">
          <Label htmlFor="name">Shop name</Label>
          <Input id="name" name="name" defaultValue={shop.name} required />
        </div>
        <div className="grid gap-1.5">
          <Label htmlFor="address">Address</Label>
          <Textarea id="address" name="address" rows={3} defaultValue={shop.address ?? ""} />
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="grid gap-1.5">
            <Label htmlFor="phone">Phone</Label>
            <Input id="phone" name="phone" type="tel" inputMode="tel" defaultValue={shop.phone ?? ""} />
          </div>
          <div className="grid gap-1.5">
            <Label htmlFor="gstin">GSTIN</Label>
            <Input
              id="gstin"
              name="gstin"
              className="uppercase"
              maxLength={15}
              placeholder="22AAAAA0000A1Z5"
              defaultValue={shop.gstin ?? ""}
            />
          </div>
        </div>
        <div className="grid gap-1.5">
          <Label htmlFor="state">State</Label>
          <select
            id="state"
            name="state"
            defaultValue={shop.state ?? ""}
            className="h-8 w-full rounded-lg border border-input bg-transparent px-2.5 text-base outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 disabled:opacity-50 md:text-sm dark:bg-input/30"
          >
            <option value="">Select state…</option>
            {INDIA_STATES.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
          <p className="text-xs text-muted-foreground">Used to decide CGST+SGST (same state) or IGST (other state).</p>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="grid gap-1.5">
            <Label htmlFor="invoicePrefix">Invoice prefix</Label>
            <Input
              id="invoicePrefix"
              name="invoicePrefix"
              className="uppercase"
              maxLength={10}
              defaultValue={shop.invoicePrefix}
              required
            />
            <p className="text-xs text-muted-foreground">Bills look like PREFIX/2026-27/0001.</p>
          </div>
          <div className="grid gap-1.5">
            <Label htmlFor="gstPercent">GST % on jewellery</Label>
            <Input
              id="gstPercent"
              name="gstPercent"
              type="number"
              step="0.01"
              min="0"
              max="100"
              inputMode="decimal"
              defaultValue={shop.gstPercent}
              required
            />
          </div>
        </div>
      </fieldset>

      {state?.error && <p className="text-sm text-destructive">{state.error}</p>}
      {!readOnly && (
        <Button type="submit" size="lg" disabled={pending} className="sm:w-fit">
          {pending ? "Saving…" : "Save settings"}
        </Button>
      )}
    </form>
  );
}
