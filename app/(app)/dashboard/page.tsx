import { NAV_ITEMS } from "@/lib/nav";
import { PagePlaceholder } from "@/components/page-placeholder";

export const metadata = { title: "Dashboard" };

export default function DashboardPage() {
  const item = NAV_ITEMS.find((i) => i.href === "/dashboard")!;
  return <PagePlaceholder title={item.label} icon={item.icon} />;
}
