import { NAV_ITEMS } from "@/lib/nav";
import { PagePlaceholder } from "@/components/page-placeholder";

export const metadata = { title: "Reports" };

export default function ReportsPage() {
  const item = NAV_ITEMS.find((i) => i.href === "/reports")!;
  return <PagePlaceholder title={item.label} icon={item.icon} />;
}
