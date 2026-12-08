import Link from "next/link";
import { notFound } from "next/navigation";
import { MessageCircle, Pencil, Phone } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { getSession } from "@/lib/auth";
import { customerBills } from "@/lib/billing";
import { getCustomer } from "@/lib/customers";
import { formatINR } from "@/lib/money";
import { cn } from "@/lib/utils";
import { formatDate } from "@/lib/date";
import { whatsappLink } from "@/lib/phone";

export const metadata = { title: "Customer" };

export default async function CustomerPage({ params }: { params: Promise<{ id: string }> }) {
  const { profile } = await getSession();
  if (!profile) return null;
  const { id } = await params;
  const [c, history] = await Promise.all([getCustomer(profile.shopId, id), customerBills(profile.shopId, id)]);
  if (!c) notFound();

  const details: [string, string | null][] = [
    ["Address", c.address],
    ["State", c.state],
    ["PAN", c.pan],
    ["Aadhaar", c.aadhaarLast4 ? `XXXX XXXX ${c.aadhaarLast4}` : null],
    ["Birthday", c.dob ? formatDate(c.dob) : null],
    ["Anniversary", c.anniversary ? formatDate(c.anniversary) : null],
    ["Notes", c.notes],
  ];

  return (
    <div className="flex flex-col gap-4">
      <div>
        <h1 className="text-2xl font-bold tracking-tight md:text-3xl">{c.name}</h1>
        <p className="text-muted-foreground tabular-nums">+91 {c.phone}</p>
      </div>
      <div className="flex flex-wrap gap-2">
        <a href={`tel:+91${c.phone}`} className={buttonVariants({ variant: "outline", size: "lg" })}>
          <Phone /> Call
        </a>
        <a
          href={whatsappLink(c.phone)}
          target="_blank"
          rel="noreferrer"
          className={buttonVariants({ variant: "outline", size: "lg" })}
        >
          <MessageCircle /> WhatsApp
        </a>
        <Link href={`/customers/${c.id}/edit`} className={buttonVariants({ size: "lg" })}>
          <Pencil /> Edit
        </Link>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Details</CardTitle>
        </CardHeader>
        <CardContent>
          <dl className="grid gap-3 sm:grid-cols-2">
            {details.map(([label, value]) => (
              <div key={label}>
                <dt className="text-xs text-muted-foreground">{label}</dt>
                <dd className="text-sm whitespace-pre-line">{value || "—"}</dd>
              </div>
            ))}
          </dl>
        </CardContent>
      </Card>

      <div className="grid grid-cols-2 gap-3">
        <Card size="sm">
          <CardContent>
            <p className="text-xs text-muted-foreground">Outstanding balance</p>
            <p className={cn("num text-2xl font-bold", history.outstandingPaise > 0 ? "text-amber-700" : "")}>
              {formatINR(history.outstandingPaise)}
            </p>
          </CardContent>
        </Card>
        <Card size="sm">
          <CardContent>
            <p className="text-xs text-muted-foreground">Total purchases</p>
            <p className="num text-2xl font-bold">{formatINR(history.purchasedPaise)}</p>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader className="flex flex-row items-center justify-between gap-2">
          <CardTitle>Purchase history</CardTitle>
          <span className="text-sm text-muted-foreground">{history.rows.length} bills</span>
        </CardHeader>
        <CardContent>
          {history.rows.length === 0 ? (
            <p className="text-sm text-muted-foreground">No bills yet.</p>
          ) : (
            <ul className="flex flex-col divide-y">
              {history.rows.map((b) => {
                const cancelled = b.status === "cancelled";
                return (
                  <li key={b.id}>
                    <Link href={`/billing/${b.id}`} className="flex items-center justify-between gap-3 py-2.5 hover:opacity-80">
                      <span className="min-w-0">
                        <span className={cn("num block truncate text-sm font-semibold", cancelled && "line-through opacity-60")}>
                          {b.invoiceNo}
                        </span>
                        <span className="block text-xs text-muted-foreground">
                          {formatDate(b.date)} · {b.type === "estimate" ? "Estimate" : "Tax invoice"}
                          {cancelled ? " · Cancelled" : ""}
                        </span>
                      </span>
                      <span className="shrink-0 text-right">
                        <span className={cn("num block font-semibold", cancelled && "line-through opacity-60")}>
                          {formatINR(b.totalPaise)}
                        </span>
                        {!cancelled && b.type === "tax_invoice" && b.balancePaise > 0 && (
                          <span className="num block text-xs font-medium text-amber-700">Due {formatINR(b.balancePaise)}</span>
                        )}
                      </span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Girvi loans</CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-sm text-muted-foreground">Will appear once the Girvi module is built (Step 14).</p>
        </CardContent>
      </Card>
    </div>
  );
}
