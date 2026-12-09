import Link from "next/link";
import { ChevronLeft } from "lucide-react";
import { getT } from "@/lib/i18n-server";

/** Page title row: optional back link, title, subtitle and action buttons. */
export async function PageHeader({
  title,
  description,
  back,
  children,
}: {
  title: React.ReactNode;
  description?: React.ReactNode;
  back?: { href: string; label: string };
  children?: React.ReactNode;
}) {
  const t = await getT();
  return (
    <div className="flex flex-col gap-1">
      {back && (
        <Link
          href={back.href}
          className="-ml-1 flex w-fit items-center gap-0.5 text-sm text-muted-foreground hover:text-foreground"
        >
          <ChevronLeft className="size-4" /> {t(back.label)}
        </Link>
      )}
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="min-w-0">
          <h1 className="text-2xl font-bold tracking-tight md:text-3xl">{typeof title === "string" ? t(title) : title}</h1>
          {description && <p className="mt-0.5 text-sm text-muted-foreground">{description}</p>}
        </div>
        {children && <div className="flex flex-wrap gap-2">{children}</div>}
      </div>
    </div>
  );
}
