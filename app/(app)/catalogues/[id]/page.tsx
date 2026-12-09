import { notFound } from "next/navigation";
import { Camera } from "lucide-react";
import { PageHeader } from "@/components/page-header";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { getSession } from "@/lib/auth";
import { metalLabel } from "@/lib/billing-config";
import { getCatalogue } from "@/lib/catalogues";
import { formatDate } from "@/lib/date";
import { formatINR } from "@/lib/money";
import { siteUrl } from "@/lib/site-url";
import { CatalogueShare } from "./catalogue-actions";

export const metadata = { title: "Catalogue" };

export default async function CataloguePage({ params }: { params: Promise<{ id: string }> }) {
  const { profile, shop } = await getSession();
  if (!profile || !shop) return null;
  const { id } = await params;
  const data = await getCatalogue(profile.shopId, id, shop.gstPercent);
  if (!data) notFound();
  const { catalogue: c, entries, total, expired } = data;
  const link = `${await siteUrl()}/c/${c.slug}`;
  const shareText = `${c.title} from ${shop.name}: ${entries.length} designs. See them here: ${link}`;

  return (
    <div className="flex flex-col gap-5">
      <PageHeader
        back={{ href: "/catalogues", label: "Catalogues" }}
        title={c.title}
        description={`${entries.length} of ${total} items in stock · ${c.showPrice ? "prices shown" : "no prices"} · ${
          c.expiresOn ? `link works till ${formatDate(c.expiresOn)}` : "link never expires"
        }`}
      />
      {expired && (
        <p className="rounded-2xl bg-destructive/10 p-3 text-sm text-destructive">This catalogue has expired. Customers see an &quot;expired&quot; message.</p>
      )}
      <Card>
        <CardHeader>
          <CardTitle>Share</CardTitle>
        </CardHeader>
        <CardContent>
          <CatalogueShare id={c.id} link={link} title={c.title} shareText={shareText} canDelete={profile.role === "owner"} />
        </CardContent>
      </Card>

      <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
        {entries.map((e) => (
          <li key={e.id} className="overflow-hidden rounded-2xl border bg-card">
            <div className="flex aspect-square items-center justify-center bg-muted">
              {e.photo ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={e.photo} alt="" loading="lazy" className="size-full object-cover" />
              ) : (
                <Camera className="size-6 text-muted-foreground" />
              )}
            </div>
            <div className="p-2.5">
              <p className="truncate text-sm font-semibold">{e.title}</p>
              <p className="num text-xs text-muted-foreground">
                {e.tagNo} · {metalLabel(e.metal)} {e.purity} · {Number(e.netWt).toFixed(2)} g
              </p>
              {c.showPrice && (
                <p className="num mt-1 text-sm font-bold text-primary">{e.pricePaise !== null ? formatINR(e.pricePaise) : "Rate not set today"}</p>
              )}
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}
