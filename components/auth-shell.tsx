import Link from "next/link";
import { Gem } from "lucide-react";

export function AuthShell({ children }: { children: React.ReactNode }) {
  return (
    <main className="flex min-h-dvh flex-col items-center justify-center gap-6 bg-[radial-gradient(ellipse_at_top,#f6ead6_0%,#faf7f2_60%)] p-4">
      <Link href="/" className="flex items-center gap-2 text-lg font-bold">
        <span className="flex size-10 items-center justify-center rounded-xl bg-primary shadow-lg shadow-primary/20">
          <Gem className="size-5 text-gold" />
        </span>
        Jewellery ERP
      </Link>
      <div className="w-full max-w-sm animate-in duration-500 fade-in slide-in-from-bottom-4">{children}</div>
      <Link href="/" className="text-sm text-muted-foreground hover:text-foreground">
        ← About the app and pricing
      </Link>
    </main>
  );
}
