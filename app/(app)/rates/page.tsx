import { NAV_ITEMS } from "@/lib/nav";
import { PagePlaceholder } from "@/components/page-placeholder";

export const metadata = { title: "Rates" };

export default function RatesPage() {
  const item = NAV_ITEMS.find((i) => i.href === "/rates")!;
  return <PagePlaceholder title={item.label} icon={item.icon} />;
}
