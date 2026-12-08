"use client";

import { useActionState, useEffect } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { keepValuesOnSubmit } from "@/lib/form";
import { saveInvoiceTerms } from "./actions";

export function TermsForm({ terms, readOnly }: { terms: string; readOnly: boolean }) {
  const [state, action, pending] = useActionState(saveInvoiceTerms, undefined);
  useEffect(() => {
    if (state?.saved) toast.success("Terms saved");
  }, [state]);

  return (
    <form action={action} onSubmit={keepValuesOnSubmit(action)} className="flex flex-col gap-3">
      <Textarea name="terms" rows={4} defaultValue={terms} disabled={readOnly} maxLength={1000} aria-label="Invoice terms" />
      {state?.error && <p className="text-sm text-destructive">{state.error}</p>}
      {!readOnly && (
        <Button type="submit" disabled={pending} className="sm:w-fit">
          {pending ? "Saving…" : "Save terms"}
        </Button>
      )}
    </form>
  );
}
