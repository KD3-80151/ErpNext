import Link from "next/link";
import { notFound } from "next/navigation";
import { MessageCircle, Pencil, Phone } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { getSession } from "@/lib/auth";
import { getCustomer } from "@/lib/customers";
import { formatDate } from "@/lib/date";
import { whatsappLink } from "@/lib/phone";

export const metadata = { title: "Customer" };

export default async function CustomerPage({ params }: { params: Promise<{ id: string }> }) {
  const { profile } = await getSession();
  if (!profile) return null;
  const { id } = await params;
  const c = await getCustomer(profile.shopId, id);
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
        <h1 className="text-2xl font-semibold tracking-tight">{c.name}</h1>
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

      {/* Filled in by the billing and Girvi steps. */}
      {[
        ["Outstanding balance", "Will appear once billing is built."],
        ["Purchase history", "Will appear once billing is built."],
        ["Girvi loans", "Will appear once the Girvi module is built."],
      ].map(([title, note]) => (
        <Card key={title}>
          <CardHeader>
            <CardTitle>{title}</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-sm text-muted-foreground">{note}</p>
          </CardContent>
        </Card>
      ))}
    </div>
  );
}
