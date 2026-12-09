import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Gem, MessageCircle, Phone } from "lucide-react";
import { metalLabel } from "@/lib/billing-config";
import { getPublicCatalogue } from "@/lib/catalogues";
import { formatINR } from "@/lib/money";
import { normalizePhone, whatsappLink } from "@/lib/phone";
import { siteUrl } from "@/lib/site-url";

// Public page: anyone with the link can see it, without logging in.
export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const data = await getPublicCatalogue((await params).slug);
  return {
    title: data ? `${data.catalogue.title} · ${data.shop.name}` : "Catalogue",
    description: data ? `${data.entries.length} designs from ${data.shop.name}` : undefined,
    // Shared privately on WhatsApp: keep it out of search engines.
    robots: { index: false, follow: false },
  };
}

export default async function PublicCatalogue({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const data = await getPublicCatalogue(slug);
  if (!data) notFound();
  const { catalogue, shop, entries, expired } = data;
  const phone = shop.phone ? normalizePhone(shop.phone) : null;
  const link = `${await siteUrl()}/c/${slug}`;
  const hasPrices = entries.some((e) => e.pricePaise !== null);

  return (
    <div className="min-h-dvh bg-background">
      <header className="bg-sidebar text-sidebar-foreground">
        <div className="mx-auto flex max-w-5xl items-center gap-3 px-4 py-5">
          <div className="flex size-14 shrink-0 items-center justify-center overflow-hidden rounded-2xl bg-gold-soft">
            {shop.logoUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={shop.logoUrl} alt="" className="size-full object-contain" />
            ) : (
              <Gem className="size-7 text-[oklch(0.55_0.12_70)]" />
            )}
          </div>
          <div className="min-w-0 flex-1">
            <p className="truncate text-lg font-bold text-sidebar-accent-foreground">{shop.name}</p>
            {shop.address && <p className="truncate text-xs text-sidebar-foreground/75">{shop.address}</p>}
          </div>
          {phone && (
            <a href={`tel:+91${phone}`} className="flex size-11 items-center justify-center rounded-full bg-sidebar-accent" aria-label="Call the shop">
              <Phone className="size-5" />
            </a>
          )}
        </div>
      </header>

      <main className="mx-auto max-w-5xl px-4 py-6">
        <h1 className="text-2xl font-bold tracking-tight md:text-3xl">{catalogue.title}</h1>
        {catalogue.note && <p className="mt-1 text-muted-foreground">{catalogue.note}</p>}

        {expired ? (
          <div className="mt-8 rounded-2xl border bg-card p-8 text-center">
            <p className="font-semibold">This catalogue has expired.</p>
            <p className="mt-1 text-sm text-muted-foreground">Please contact the shop for the latest designs.</p>
          </div>
        ) : entries.length === 0 ? (
          <div className="mt-8 rounded-2xl border bg-card p-8 text-center">
            <p className="font-semibold">All pieces in this catalogue are sold.</p>
            <p className="mt-1 text-sm text-muted-foreground">Please contact the shop for new designs.</p>
          </div>
        ) : (
          <>
            <p className="mt-1 text-sm text-muted-foreground">{entries.length} designs available</p>
            <ul className="stagger mt-5 grid grid-cols-2 gap-3 md:grid-cols-3 lg:grid-cols-4">
              {entries.map((e) => {
                const ask = `Hello ${shop.name}, I am interested in ${e.title} (code ${e.tagNo}, ${metalLabel(e.metal)} ${e.purity}, ${Number(e.netWt).toFixed(2)} g) from your catalogue "${catalogue.title}": ${link}`;
                return (
                  <li key={e.id} className="flex flex-col overflow-hidden rounded-2xl border bg-card shadow-[0_1px_2px_oklch(0.3_0.04_40/0.06)] transition-all duration-300 hover:-translate-y-1 hover:shadow-xl">
                    <div className="flex aspect-square items-center justify-center bg-white">
                      {e.photo ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={e.photo} alt={e.title} loading="lazy" className="size-full object-cover" />
                      ) : (
                        <Gem className="size-8 text-muted-foreground" />
                      )}
                    </div>
                    <div className="flex flex-1 flex-col gap-0.5 p-3">
                      <p className="text-sm font-semibold leading-snug">{e.title}</p>
                      <p className="num text-xs text-muted-foreground">
                        {metalLabel(e.metal)} {e.purity} · {Number(e.netWt).toFixed(2)} g{e.huid ? " · Hallmarked" : ""}
                      </p>
                      <p className="text-[11px] text-muted-foreground">Code {e.tagNo}</p>
                      {e.pricePaise !== null && <p className="num mt-1 text-base font-bold text-primary">{formatINR(e.pricePaise)}</p>}
                      {phone && (
                        <a
                          href={whatsappLink(phone, ask)}
                          target="_blank"
                          rel="noreferrer"
                          className="mt-auto flex h-10 items-center justify-center gap-1.5 rounded-xl bg-[#1f8f4e] pt-0 text-sm font-semibold text-white hover:bg-[#1a7a43]"
                          style={{ marginTop: "0.6rem" }}
                        >
                          <MessageCircle className="size-4" /> Enquire
                        </a>
                      )}
                    </div>
                  </li>
                );
              })}
            </ul>
            {hasPrices && (
              <p className="mt-6 text-center text-xs text-muted-foreground">
                Prices are approximate at today&apos;s gold/silver rate, including GST, and may change.
              </p>
            )}
          </>
        )}
      </main>
    </div>
  );
}
