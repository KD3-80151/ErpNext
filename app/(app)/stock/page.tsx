import Link from "next/link";
import { Camera, Plus, Search } from "lucide-react";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { getSession } from "@/lib/auth";
import { PAGE_SIZE, listCategories, listItems, stockSummary, type StockFilters } from "@/lib/stock";
import { getCustomPurities, purityOptions } from "@/lib/purity";
import { METALS, STATUSES, selectClass, statusLabel } from "@/lib/stock-config";
import { formatGrams } from "@/lib/weight";
import { LabelSelection } from "./label-selection";
import { ScanButton } from "./scan-button";

export const metadata = { title: "Stock" };

const FILTER_KEYS = ["q", "status", "category", "metal", "purity", "minWt", "maxWt"] as const;

export default async function StockPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { profile, shop } = await getSession();
  if (!profile) return null;

  const sp = await searchParams;
  const one = (k: string) => (typeof sp[k] === "string" ? (sp[k] as string) : undefined);
  const filters: StockFilters = {};
  for (const k of FILTER_KEYS) filters[k] = one(k) || undefined;
  const page = Math.max(1, Math.floor(Number(one("page"))) || 1);

  const [{ rows, total }, summary, categories] = await Promise.all([
    listItems(profile.shopId, filters, page),
    stockSummary(profile.shopId),
    listCategories(profile.shopId),
  ]);

  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const filtersOpen = FILTER_KEYS.some((k) => k !== "q" && filters[k]);
  const pageHref = (p: number) => {
    const q = new URLSearchParams();
    for (const k of FILTER_KEYS) if (filters[k]) q.set(k, filters[k]!);
    q.set("page", String(p));
    return `/stock?${q}`;
  };

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center justify-between gap-2">
        <h1 className="text-2xl font-bold tracking-tight md:text-3xl">Stock</h1>
        <div className="flex gap-2">
          <ScanButton />
          <Link href="/stock/new" className={buttonVariants({ size: "lg" })}>
            <Plus /> Add item
          </Link>
        </div>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>In stock</CardTitle>
        </CardHeader>
        <CardContent>
          {summary.length === 0 ? (
            <p className="text-sm text-muted-foreground">No items in stock yet.</p>
          ) : (
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              {summary.map((s) => (
                <div key={`${s.metal}-${s.purity}`} className="rounded-lg border p-3">
                  <p className="text-xs text-muted-foreground capitalize">
                    {s.metal} {s.purity}
                  </p>
                  <p className="text-lg font-semibold tabular-nums">{formatGrams(s.netWt)}</p>
                  <p className="text-xs text-muted-foreground">
                    {s.pieces} {s.pieces === 1 ? "piece" : "pieces"}
                  </p>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Plain GET form: filters live in the URL, so back/refresh keep them. */}
      <form key={JSON.stringify(filters)} action="/stock" className="flex flex-col gap-3">
        <div className="flex gap-2">
          <Input
            name="q"
            defaultValue={filters.q}
            placeholder="Search tag no, name, HUID, category"
            className="h-10 bg-background"
          />
          <Button type="submit" size="lg">
            <Search /> Search
          </Button>
        </div>
        <details open={filtersOpen} className="rounded-lg border bg-background p-3">
          <summary className="cursor-pointer text-sm font-medium">Filters</summary>
          <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-3">
            <select name="status" aria-label="Status" className={selectClass} defaultValue={filters.status ?? "in_stock"}>
              <option value="all">All statuses</option>
              {STATUSES.map((s) => (
                <option key={s.value} value={s.value}>
                  {s.label}
                </option>
              ))}
            </select>
            <select name="category" aria-label="Category" className={selectClass} defaultValue={filters.category ?? ""}>
              <option value="">All categories</option>
              {categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
            <select name="metal" aria-label="Metal" className={selectClass} defaultValue={filters.metal ?? ""}>
              <option value="">All metals</option>
              {METALS.map((m) => (
                <option key={m.value} value={m.value}>
                  {m.label}
                </option>
              ))}
            </select>
            <select name="purity" aria-label="Purity" className={selectClass} defaultValue={filters.purity ?? ""}>
              <option value="">All purities</option>
              {[...purityOptions("gold", getCustomPurities(shop?.settings)), ...purityOptions("silver", [])].map((p) => (
                <option key={p} value={p}>
                  {p}
                </option>
              ))}
            </select>
            <Input
              name="minWt"
              inputMode="decimal"
              placeholder="Min net wt (g)"
              defaultValue={filters.minWt}
              className="h-10"
            />
            <Input
              name="maxWt"
              inputMode="decimal"
              placeholder="Max net wt (g)"
              defaultValue={filters.maxWt}
              className="h-10"
            />
          </div>
          <div className="mt-3 flex gap-2">
            <Button type="submit">Apply</Button>
            <Link href="/stock" className={buttonVariants({ variant: "ghost" })}>
              Clear
            </Link>
          </div>
        </details>
      </form>

      <p className="text-sm text-muted-foreground">
        {total} {total === 1 ? "item" : "items"}
      </p>

      {rows.length > 0 && (
        <LabelSelection key={pageHref(page)}>
          <ul className="stagger grid gap-2 sm:grid-cols-2">
            {rows.map(({ item, category, photo }) => (
              <li key={item.id} className="flex items-center gap-2">
                <label className="flex shrink-0 items-center self-stretch px-1">
                  <input type="checkbox" name="id" value={item.id} className="size-5 accent-primary" />
                  <span className="sr-only">Select {item.tagNo} for label printing</span>
                </label>
                <Link
                  href={`/stock/${item.id}`}
                  className="flex min-w-0 flex-1 items-center gap-3 rounded-2xl border bg-card p-2 transition-all duration-200 hover:-translate-y-0.5 hover:border-primary/30 hover:shadow-md active:scale-[0.99]"
                >
                  <div className="flex size-16 shrink-0 items-center justify-center overflow-hidden rounded-md bg-muted">
                    {photo ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={photo} alt="" loading="lazy" className="size-full object-cover" />
                    ) : (
                      <Camera className="size-5 text-muted-foreground" />
                    )}
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-semibold">
                      {item.tagNo} · {item.name || category}
                    </p>
                    <p className="truncate text-xs text-muted-foreground">
                      {category} · <span className="capitalize">{item.metal}</span> {item.purity}
                      {item.huid ? ` · ${item.huid}` : ""}
                    </p>
                    <p className="text-sm tabular-nums">Net {formatGrams(item.netWt)}</p>
                  </div>
                  {item.status !== "in_stock" && (
                    <span className="shrink-0 rounded-full border px-2 py-0.5 text-xs">{statusLabel(item.status)}</span>
                  )}
                </Link>
              </li>
            ))}
          </ul>
        </LabelSelection>
      )}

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
