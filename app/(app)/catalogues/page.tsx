import Link from "next/link";
import { BookImage, Plus } from "lucide-react";
import { PageHeader } from "@/components/page-header";
import { buttonVariants } from "@/components/ui/button";
import { getSession } from "@/lib/auth";
import { listCatalogues } from "@/lib/catalogues";
import { formatDate } from "@/lib/date";
import { cn } from "@/lib/utils";

export const metadata = { title: "Catalogues" };

export default async function CataloguesPage() {
  const { profile } = await getSession();
  if (!profile) return null;
  const list = await listCatalogues(profile.shopId);

  return (
    <div className="flex flex-col gap-5">
      <PageHeader title="Catalogues" description="Share a link of chosen pieces on WhatsApp. Sold pieces disappear from it by themselves.">
        <Link href="/catalogues/new" className={buttonVariants({ size: "lg" })}>
          <Plus /> New catalogue
        </Link>
      </PageHeader>

      {list.length === 0 ? (
        <div className="flex flex-col items-center gap-3 rounded-2xl border border-dashed p-10 text-center text-muted-foreground">
          <BookImage className="size-10" />
          <p className="text-sm">No catalogues yet.</p>
          <Link href="/catalogues/new" className={buttonVariants()}>
            <Plus /> Make your first catalogue
          </Link>
        </div>
      ) : (
        <ul className="stagger grid gap-2 sm:grid-cols-2">
          {list.map((c) => (
            <li key={c.id}>
              <Link href={`/catalogues/${c.id}`} className="flex items-center gap-3 rounded-2xl border bg-card p-3 transition-all duration-200 hover:-translate-y-0.5 hover:border-primary/30 hover:shadow-md">
                <div className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-gold-soft">
                  <BookImage className="size-5 text-[oklch(0.55_0.12_70)]" />
                </div>
                <div className="min-w-0 flex-1">
                  <p className="truncate font-semibold">{c.title}</p>
                  <p className="text-xs text-muted-foreground">
                    {c.inStock} of {c.total} in stock · {c.showPrice ? "with prices" : "no prices"}
                  </p>
                </div>
                <span
                  className={cn(
                    "shrink-0 rounded-full px-2 py-0.5 text-xs font-medium",
                    c.expired ? "bg-destructive/10 text-destructive" : "bg-success/10 text-success",
                  )}
                >
                  {c.expired ? "Expired" : c.expiresOn ? `Till ${formatDate(c.expiresOn)}` : "Active"}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
