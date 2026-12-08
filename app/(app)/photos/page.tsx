import Link from "next/link";
import { PageHeader } from "@/components/page-header";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { getSession } from "@/lib/auth";
import { getPhotoItem, recentStudioPhotos } from "@/lib/photos";
import { isUuid } from "@/lib/stock";
import { StudioTabs } from "./studio-tabs";

export const metadata = { title: "Photos" };

export default async function PhotosPage({ searchParams }: { searchParams: Promise<{ item?: string }> }) {
  const { profile, shop } = await getSession();
  if (!profile || !shop) return null;
  const { item } = await searchParams;
  const [initialItem, recent] = await Promise.all([
    typeof item === "string" && isUuid(item) ? getPhotoItem(profile.shopId, item) : null,
    recentStudioPhotos(profile.shopId),
  ]);

  return (
    <div className="flex flex-col gap-5">
      <PageHeader title="Photo studio" description="Clean catalogue photos: remove the background, pick a backdrop, add your logo, save to the item." />
      <StudioTabs key={initialItem?.id ?? "none"} shopId={profile.shopId} logoUrl={shop.logoUrl} initialItem={initialItem} />

      <Card>
        <CardHeader>
          <CardTitle>Recent photos</CardTitle>
        </CardHeader>
        <CardContent>
          {recent.length === 0 ? (
            <p className="text-sm text-muted-foreground">No edited photos yet.</p>
          ) : (
            <ul className="grid grid-cols-3 gap-2 sm:grid-cols-4 lg:grid-cols-6">
              {recent.map((p) => (
                <li key={p.id}>
                  <Link href={`/stock/${p.itemId}`} className="block overflow-hidden rounded-xl border bg-white hover:opacity-90">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={p.url!} alt="" loading="lazy" className="aspect-square w-full object-cover" />
                    <p className="truncate px-2 py-1 text-xs font-medium">
                      {p.tagNo} · {p.name || p.category}
                    </p>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
