"use client";

import { useState } from "react";
import type { BillItemOption } from "@/app/(app)/billing/types";
import { cn } from "@/lib/utils";
import { BatchStudio } from "./batch-studio";
import { PhotoStudio } from "./photo-studio";

export function StudioTabs(props: { shopId: string; logoUrl: string | null; initialItem: BillItemOption | null }) {
  const [tab, setTab] = useState<"single" | "batch">("single");
  return (
    <div className="flex flex-col gap-4">
      <div role="tablist" className="grid w-full max-w-sm grid-cols-2 gap-1 rounded-2xl bg-secondary p-1">
        {(
          [
            ["single", "One photo"],
            ["batch", "Many photos"],
          ] as const
        ).map(([id, label]) => (
          <button
            key={id}
            role="tab"
            aria-selected={tab === id}
            onClick={() => setTab(id)}
            className={cn(
              "h-10 rounded-xl text-sm",
              tab === id ? "bg-card font-semibold shadow-sm ring-1 ring-border" : "text-muted-foreground",
            )}
          >
            {label}
          </button>
        ))}
      </div>
      {/* Both stay mounted so switching tabs does not lose work. */}
      <div hidden={tab !== "single"}>
        <PhotoStudio {...props} />
      </div>
      <div hidden={tab !== "batch"}>
        <BatchStudio shopId={props.shopId} logoUrl={props.logoUrl} />
      </div>
    </div>
  );
}
