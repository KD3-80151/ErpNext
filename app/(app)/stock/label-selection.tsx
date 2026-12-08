"use client";

import { useRef, useState } from "react";
import { Printer } from "lucide-react";
import { Button } from "@/components/ui/button";

/** Wraps the stock list: tick items, then print their tag labels. */
export function LabelSelection({ children }: { children: React.ReactNode }) {
  const formRef = useRef<HTMLFormElement>(null);
  const [selected, setSelected] = useState(0);

  const boxes = () => Array.from(formRef.current?.querySelectorAll<HTMLInputElement>('input[name="id"]') ?? []);
  const recount = () => setSelected(boxes().filter((b) => b.checked).length);

  function setAll(checked: boolean) {
    for (const b of boxes()) b.checked = checked;
    recount();
  }

  return (
    <form ref={formRef} action="/print/labels" onChange={recount} className="flex flex-col gap-2">
      <div className="flex flex-wrap items-center gap-2">
        <Button type="button" variant="outline" onClick={() => setAll(true)}>
          Select all
        </Button>
        {selected > 0 && (
          <Button type="button" variant="ghost" onClick={() => setAll(false)}>
            Clear
          </Button>
        )}
        <Button type="submit" disabled={selected === 0} className="ml-auto">
          <Printer /> Print labels{selected > 0 ? ` (${selected})` : ""}
        </Button>
      </div>
      {children}
    </form>
  );
}
