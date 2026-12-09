import { desc } from "drizzle-orm";
import { Inbox, MessageCircle, Phone } from "lucide-react";
import { PageHeader } from "@/components/page-header";
import { buttonVariants } from "@/components/ui/button";
import { db } from "@/db";
import { leads } from "@/db/schema";
import { getSession } from "@/lib/auth";
import { whatsappLink } from "@/lib/phone";
import { PLANS, PRODUCT } from "@/lib/site-config";
import { StatusSelect } from "./status-select";

export const metadata = { title: "Enquiries" };

export default async function EnquiriesPage() {
  const { profile } = await getSession();
  if (!profile) return null;
  if (profile.role !== "owner") {
    return (
      <div className="flex flex-col gap-5">
        <PageHeader title="Enquiries" />
        <p className="rounded-2xl border bg-card p-6 text-sm text-muted-foreground">Only the owner can see website enquiries.</p>
      </div>
    );
  }
  const rows = await db.select().from(leads).orderBy(desc(leads.createdAt)).limit(300);
  const when = new Intl.DateTimeFormat("en-IN", { timeZone: "Asia/Kolkata", day: "2-digit", month: "short", hour: "numeric", minute: "2-digit" });
  const fresh = rows.filter((r) => r.status === "new").length;

  return (
    <div className="flex flex-col gap-5">
      <PageHeader title="Enquiries" description={`Shop owners who asked for a demo on the website · ${fresh} new`} />
      {rows.length === 0 ? (
        <div className="flex flex-col items-center gap-3 rounded-2xl border border-dashed p-10 text-center text-muted-foreground">
          <Inbox className="size-10" />
          <p className="text-sm">No enquiries yet. Share your website link with shop owners.</p>
        </div>
      ) : (
        <ul className="stagger flex flex-col gap-2">
          {rows.map((r) => (
            <li key={r.id} className="flex flex-wrap items-center gap-3 rounded-2xl border bg-card p-3">
              <div className="min-w-0 flex-1">
                <p className="truncate font-semibold">
                  {r.shopName} <span className="font-normal text-muted-foreground">· {r.name}</span>
                </p>
                <p className="truncate text-xs text-muted-foreground">
                  +91 {r.phone}
                  {r.city ? ` · ${r.city}` : ""}
                  {r.plan ? ` · ${PLANS.find((p) => p.id === r.plan)?.name ?? r.plan} plan` : ""} · {when.format(r.createdAt)}
                </p>
                {r.message && <p className="mt-1 text-sm">{r.message}</p>}
              </div>
              <a href={`tel:+91${r.phone}`} className={buttonVariants({ variant: "outline", size: "icon" })} aria-label={`Call ${r.name}`}>
                <Phone />
              </a>
              <a
                href={whatsappLink(r.phone, `Namaste ${r.name}, thank you for your interest in ${PRODUCT.name} for ${r.shopName}. When is a good time for a short demo?`)}
                target="_blank"
                rel="noreferrer"
                className={buttonVariants({ variant: "outline", size: "icon" })}
                aria-label={`WhatsApp ${r.name}`}
              >
                <MessageCircle />
              </a>
              <StatusSelect id={r.id} status={r.status} />
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
