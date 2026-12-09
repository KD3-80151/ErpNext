"use client";

import { useState } from "react";
import type { BillItemOption } from "@/app/(app)/billing/types";
import { cn } from "@/lib/utils";
import { AiStudio } from "./ai-studio";
import { BatchStudio } from "./batch-studio";
import { PhotoStudio } from "./photo-studio";

type Ai = { left: number; dailyLimit: number; problem: string | null; testMode: boolean } | null;

export function StudioTabs({ ai, ...props }: { shopId: string; logoUrl: string | null; initialItem: BillItemOption | null; ai: Ai }) {
  const [tab, setTab] = useState<"single" | "batch" | "ai">("single");
  const tabs = [
    ["single", "One photo"],
    ["batch", "Many photos"],
    ...(ai ? ([["ai", "AI model photo"]] as const) : []),
  ] as const;
  return (
    <div className="flex flex-col gap-4">
      <div role="tablist" className={cn("grid w-full gap-1 rounded-2xl bg-secondary p-1", ai ? "max-w-lg grid-cols-3" : "max-w-sm grid-cols-2")}>
        {tabs.map(([id, label]) => (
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
      {ai && (
        <div hidden={tab !== "ai"}>
          <AiStudio initialItem={props.initialItem} {...ai} />
        </div>
      )}
    </div>
  );
}
