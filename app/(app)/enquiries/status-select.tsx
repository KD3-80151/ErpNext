"use client";

import { useTransition } from "react";
import { selectClass } from "@/lib/stock-config";
import { cn } from "@/lib/utils";
import { setLeadStatus } from "./actions";

export function StatusSelect({ id, status }: { id: string; status: string }) {
  const [pending, start] = useTransition();
  return (
    <select
      aria-label="Status"
      disabled={pending}
      defaultValue={status}
      onChange={(e) => start(() => setLeadStatus(id, e.target.value as "new" | "contacted" | "closed"))}
      className={cn(selectClass, "h-9 w-32 text-sm", status === "new" && "border-primary text-primary")}
    >
      <option value="new">New</option>
      <option value="contacted">Contacted</option>
      <option value="closed">Closed</option>
    </select>
  );
}
