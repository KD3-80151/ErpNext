import { NAV_ITEMS } from "@/lib/nav";
import { PagePlaceholder } from "@/components/page-placeholder";

export const metadata = { title: "Stock" };

export default function StockPage() {
  const item = NAV_ITEMS.find((i) => i.href === "/stock")!;
  return <PagePlaceholder title={item.label} icon={item.icon} />;
}
