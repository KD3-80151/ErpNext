"use client";

import { useActionState } from "react";
import Link from "next/link";
import { saveCustomer } from "./actions";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { keepValuesOnSubmit } from "@/lib/form";
import { INDIA_STATES } from "@/lib/india-states";
import { selectClass } from "@/lib/stock-config";

export type CustomerFormValues = {
  name: string;
  phone: string;
  address: string;
  state: string;
  pan: string;
  aadhaarLast4: string;
  dob: string;
  anniversary: string;
  notes: string;
};

export function CustomerForm({ customerId, initial }: { customerId: string | null; initial: CustomerFormValues }) {
  const [state, action, pending] = useActionState(saveCustomer.bind(null, customerId), undefined);

  function input(key: keyof CustomerFormValues, label: string, props: React.ComponentProps<"input"> = {}) {
    return (
      <div className="grid content-start gap-1.5">
        <Label htmlFor={key}>{label}</Label>
        <Input id={key} name={key} className="h-10" defaultValue={initial[key]} autoComplete="off" {...props} />
      </div>
    );
  }

  return (
    <form action={action} onSubmit={keepValuesOnSubmit(action)} className="flex flex-col gap-4">
      <Card>
        <CardContent className="grid gap-4 sm:grid-cols-2">
          {input("name", "Name", { required: true })}
          {input("phone", "Mobile number", { type: "tel", inputMode: "tel", required: true })}
          <div className="grid gap-1.5 sm:col-span-2">
            <Label htmlFor="address">Address</Label>
            <Textarea id="address" name="address" rows={2} defaultValue={initial.address} />
          </div>
          <div className="grid content-start gap-1.5">
            <Label htmlFor="state">State (for GST)</Label>
            <select id="state" name="state" className={selectClass} defaultValue={initial.state}>
              <option value="">Select state…</option>
              {INDIA_STATES.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          </div>
          {input("pan", "PAN (optional)", { maxLength: 10, className: "h-10 uppercase" })}
          {input("aadhaarLast4", "Aadhaar, last 4 digits only", { maxLength: 4, inputMode: "numeric" })}
          {input("dob", "Birthday", { type: "date" })}
          {input("anniversary", "Anniversary", { type: "date" })}
          <div className="grid gap-1.5 sm:col-span-2">
            <Label htmlFor="notes">Notes</Label>
            <Textarea id="notes" name="notes" rows={2} defaultValue={initial.notes} />
          </div>
        </CardContent>
      </Card>

      {state?.error && <p className="text-sm text-destructive">{state.error}</p>}
      <div className="flex gap-2">
        <Button type="submit" size="lg" disabled={pending} className="flex-1 sm:flex-none">
          {pending ? "Saving…" : customerId ? "Save changes" : "Add customer"}
        </Button>
        <Link
          href={customerId ? `/customers/${customerId}` : "/customers"}
          className={buttonVariants({ variant: "outline", size: "lg" })}
        >
          Cancel
        </Link>
      </div>
    </form>
  );
}
