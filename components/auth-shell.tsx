import { Gem } from "lucide-react";

export function AuthShell({ children }: { children: React.ReactNode }) {
  return (
    <main className="flex min-h-dvh flex-col items-center justify-center gap-6 bg-muted/40 p-4">
      <div className="flex items-center gap-2 text-lg font-semibold">
        <Gem className="size-6 text-amber-600" />
        Jewellery ERP
      </div>
      <div className="w-full max-w-sm">{children}</div>
    </main>
  );
}
