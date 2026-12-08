"use client";

import { useState, useTransition } from "react";
import { toast } from "sonner";
import { Plus, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { customPurityBp } from "@/lib/purity";
import { saveCustomPurities } from "./actions";

export function CustomPuritiesForm({ initial, readOnly }: { initial: string[]; readOnly: boolean }) {
  const [list, setList] = useState(initial);
  const [value, setValue] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  function save(next: string[]) {
    setError(null);
    startTransition(async () => {
      const res = await saveCustomPurities(next);
      if (res.error) setError(res.error);
      else {
        setList(next);
        toast.success("Purities saved");
      }
    });
  }

  function add() {
    const code = `${value.trim().replace(/%$/, "")}%`;
    const bp = customPurityBp(code);
    if (bp === null) {
      setError("Enter a percent between 1 and 99.99, like 60 or 58.5.");
      return;
    }
    const clean = `${Number((bp / 100).toFixed(2))}%`;
    if (list.includes(clean)) {
      setError(`${clean} is already in the list.`);
      return;
    }
    setValue("");
    save([...list, clean]);
  }

  return (
    <div className="flex flex-col gap-3">
      {list.length === 0 ? (
        <p className="text-sm text-muted-foreground">None yet.</p>
      ) : (
        <ul className="flex flex-wrap gap-2">
          {list.map((p) => (
            <li key={p} className="num flex items-center gap-1 rounded-full border bg-gold-soft py-1 pr-1 pl-3 text-sm font-semibold">
              Gold {p}
              {!readOnly && (
                <button
                  type="button"
                  aria-label={`Remove ${p}`}
                  disabled={pending}
                  onClick={() => save(list.filter((x) => x !== p))}
                  className="flex size-6 items-center justify-center rounded-full hover:bg-black/5"
                >
                  <X className="size-3.5" />
                </button>
              )}
            </li>
          ))}
        </ul>
      )}
      {!readOnly && (
        <div className="flex max-w-sm gap-2">
          <div className="relative flex-1">
            <Input
              aria-label="Purity percent"
              inputMode="decimal"
              placeholder="e.g. 60"
              value={value}
              onChange={(e) => setValue(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  add();
                }
              }}
              className="num pr-8"
            />
            <span className="pointer-events-none absolute top-1/2 right-3 -translate-y-1/2 text-muted-foreground">%</span>
          </div>
          <Button onClick={add} disabled={pending || !value.trim()}>
            <Plus /> Add purity
          </Button>
        </div>
      )}
      {error && <p className="text-sm text-destructive">{error}</p>}
    </div>
  );
}
