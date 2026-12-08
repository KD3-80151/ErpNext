import { getSession } from "@/lib/auth";
import { getBill } from "@/lib/billing";
import { renderInvoicePdf } from "@/lib/pdf/invoice-pdf";

export const runtime = "nodejs";

/** GET /billing/:id/pdf?size=a4|thermal&download=1 → the bill as a PDF. */
export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { profile, shop } = await getSession();
  if (!profile || !shop) return new Response("Not allowed", { status: 403 });
  const { id } = await params;
  const data = await getBill(profile.shopId, id);
  if (!data) return new Response("Bill not found", { status: 404 });

  const url = new URL(req.url);
  const size = url.searchParams.get("size") === "thermal" ? "thermal" : "a4";
  const pdf = await renderInvoicePdf(data, shop, size);
  const name = `${data.bill.invoiceNo.replace(/\//g, "-")}${size === "thermal" ? "-receipt" : ""}.pdf`;

  return new Response(new Uint8Array(pdf), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `${url.searchParams.get("download") ? "attachment" : "inline"}; filename="${name}"`,
      "Cache-Control": "private, no-store",
    },
  });
}
