import Link from "next/link";
import { Cake, Heart, MessageCircle, Plus, Search } from "lucide-react";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { getSession } from "@/lib/auth";
import { CUSTOMERS_PAGE_SIZE, celebrationsThisMonth, listCustomers } from "@/lib/customers";
import { formatDate, todayIST } from "@/lib/date";
import { whatsappLink } from "@/lib/phone";

export const metadata = { title: "Customers" };

function greeting(kind: "birthday" | "anniversary", name: string, shopName: string) {
  const wish = kind === "birthday" ? "a very Happy Birthday" : "a very Happy Anniversary";
  return `Dear ${name}, wishing you ${wish}! Warm regards, ${shopName}`;
}

export default async function CustomersPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string | string[]; page?: string }>;
}) {
  const { profile, shop } = await getSession();
  if (!profile || !shop) return null;

  const sp = await searchParams;
  const q = typeof sp.q === "string" ? sp.q : undefined;
  const page = Math.max(1, Math.floor(Number(sp.page)) || 1);
  const today = todayIST();

  const [{ rows, total }, celebrations] = await Promise.all([
    listCustomers(profile.shopId, q, page),
    celebrationsThisMonth(profile.shopId, today),
  ]);
  const pages = Math.max(1, Math.ceil(total / CUSTOMERS_PAGE_SIZE));
  const pageHref = (p: number) => `/customers?${new URLSearchParams({ ...(q ? { q } : {}), page: String(p) })}`;

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center justify-between gap-2">
        <h1 className="text-2xl font-bold tracking-tight md:text-3xl">Customers</h1>
        <Link href="/customers/new" className={buttonVariants({ size: "lg" })}>
          <Plus /> Add customer
        </Link>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Birthdays and anniversaries this month</CardTitle>
        </CardHeader>
        <CardContent>
          {celebrations.length === 0 ? (
            <p className="text-sm text-muted-foreground">None this month.</p>
          ) : (
            <ul className="flex max-h-72 flex-col divide-y overflow-y-auto">
              {celebrations.map((c) => {
                const Icon = c.kind === "birthday" ? Cake : Heart;
                const isToday = c.date.slice(5) === today.slice(5);
                return (
                  <li key={`${c.id}-${c.kind}`} className="flex items-center gap-3 py-2">
                    <Icon className="size-4 shrink-0 text-amber-600" />
                    <div className="min-w-0 flex-1">
                      <Link href={`/customers/${c.id}`} className="block truncate text-sm font-medium hover:underline">
                        {c.name}
                      </Link>
                      <p className="text-xs text-muted-foreground">
                        {c.kind === "birthday" ? "Birthday" : "Anniversary"} · {formatDate(c.date).slice(0, 5)}
                        {isToday && <span className="ml-1 font-semibold text-amber-700">Today</span>}
                      </p>
                    </div>
                    <a
                      href={whatsappLink(c.phone, greeting(c.kind, c.name, shop.name))}
                      target="_blank"
                      rel="noreferrer"
                      className={buttonVariants({ variant: "outline" })}
                    >
                      <MessageCircle /> Wish
                    </a>
                  </li>
                );
              })}
            </ul>
          )}
        </CardContent>
      </Card>

      <form key={q ?? ""} action="/customers" className="flex gap-2">
        <Input name="q" defaultValue={q} placeholder="Search by mobile number or name" className="h-10 bg-background" />
        <Button type="submit" size="lg">
          <Search /> Search
        </Button>
      </form>

      <p className="text-sm text-muted-foreground">
        {total} {total === 1 ? "customer" : "customers"}
        {q ? (
          <>
            {" "}
            found ·{" "}
            <Link href="/customers" className="underline">
              Clear search
            </Link>
          </>
        ) : null}
      </p>

      <ul className="stagger grid gap-2 sm:grid-cols-2">
        {rows.map((c) => (
          <li key={c.id}>
            <Link href={`/customers/${c.id}`} className="block rounded-2xl border bg-card p-3 transition-all duration-200 hover:-translate-y-0.5 hover:border-primary/30 hover:shadow-md active:scale-[0.99]">
              <p className="truncate text-sm font-semibold">{c.name}</p>
              <p className="truncate text-sm text-muted-foreground tabular-nums">+91 {c.phone}</p>
            </Link>
          </li>
        ))}
      </ul>

      {pages > 1 && (
        <div className="flex items-center justify-center gap-3">
          {page > 1 && (
            <Link href={pageHref(page - 1)} className={buttonVariants({ variant: "outline" })}>
              Previous
            </Link>
          )}
          <span className="text-sm text-muted-foreground">
            Page {page} of {pages}
          </span>
          {page < pages && (
            <Link href={pageHref(page + 1)} className={buttonVariants({ variant: "outline" })}>
              Next
            </Link>
          )}
        </div>
      )}
    </div>
  );
}
