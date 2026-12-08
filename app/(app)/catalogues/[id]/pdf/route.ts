import { getSession } from "@/lib/auth";
import { getCatalogue } from "@/lib/catalogues";
import { todayIST } from "@/lib/date";
import { renderCataloguePdf } from "@/lib/pdf/catalogue-pdf";
import "@/lib/pdf/fonts";
import { siteUrl } from "@/lib/site-url";

export const runtime = "nodejs";
export const maxDuration = 60;

export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { profile, shop } = await getSession();
  if (!profile || !shop) return new Response("Not allowed", { status: 403 });
  const { id } = await params;
  const data = await getCatalogue(profile.shopId, id, shop.gstPercent);
  if (!data) return new Response("Catalogue not found", { status: 404 });

  const pdf = await renderCataloguePdf({
    title: data.catalogue.title,
    note: data.catalogue.note,
    shop,
    entries: data.entries,
    link: `${await siteUrl()}/c/${data.catalogue.slug}`,
    date: todayIST(),
  });
  const name = `${data.catalogue.title.replace(/[^A-Za-z0-9 _-]/g, "").trim().replace(/\s+/g, "-") || "catalogue"}.pdf`;
  return new Response(new Uint8Array(pdf), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `${new URL(req.url).searchParams.get("download") ? "attachment" : "inline"}; filename="${name}"`,
      "Cache-Control": "private, no-store",
    },
  });
}
