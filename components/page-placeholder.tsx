import type { LucideIcon } from "lucide-react";

export function PagePlaceholder({ title, icon: Icon, note }: { title: string; icon: LucideIcon; note?: string }) {
  return (
    <div className="flex flex-col gap-4">
      <h1 className="text-2xl font-bold tracking-tight md:text-3xl">{title}</h1>
      <div className="flex flex-col items-center justify-center gap-3 rounded-xl border border-dashed p-10 text-center text-muted-foreground">
        <Icon className="size-10" />
        <p className="text-sm">{note ?? "Coming soon."}</p>
      </div>
    </div>
  );
}
