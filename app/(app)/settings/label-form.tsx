"use client";

import { useActionState, useEffect } from "react";
import { toast } from "sonner";
import { saveLabelSettings } from "./actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { keepValuesOnSubmit } from "@/lib/form";
import { LABEL_LIMITS, type LabelSettings } from "@/lib/label";

export function LabelForm({ label, readOnly }: { label: LabelSettings; readOnly: boolean }) {
  const [state, action, pending] = useActionState(saveLabelSettings, undefined);

  useEffect(() => {
    if (state?.saved) toast.success("Label settings saved");
  }, [state]);

  return (
    <form action={action} onSubmit={keepValuesOnSubmit(action)} className="flex flex-col gap-4">
      <fieldset disabled={readOnly} className="grid gap-4 sm:grid-cols-3">
        <div className="grid content-start gap-1.5">
          <Label htmlFor="widthMm">Width (mm)</Label>
          <Input
            id="widthMm"
            name="widthMm"
            type="number"
            step="0.5"
            min={LABEL_LIMITS.minWidth}
            max={LABEL_LIMITS.maxWidth}
            defaultValue={label.widthMm}
            required
          />
        </div>
        <div className="grid content-start gap-1.5">
          <Label htmlFor="heightMm">Height (mm)</Label>
          <Input
            id="heightMm"
            name="heightMm"
            type="number"
            step="0.5"
            min={LABEL_LIMITS.minHeight}
            max={LABEL_LIMITS.maxHeight}
            defaultValue={label.heightMm}
            required
          />
        </div>
        <div className="grid content-start gap-1.5">
          <Label htmlFor="shortName">Short shop name</Label>
          <Input id="shortName" name="shortName" maxLength={LABEL_LIMITS.maxName} defaultValue={label.shortName} />
        </div>
      </fieldset>
      {state?.error && <p className="text-sm text-destructive">{state.error}</p>}
      {!readOnly && (
        <Button type="submit" disabled={pending} className="sm:w-fit">
          {pending ? "Saving…" : "Save label settings"}
        </Button>
      )}
    </form>
  );
}
