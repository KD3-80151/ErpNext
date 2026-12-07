import { NAV_ITEMS } from "@/lib/nav";
import { PagePlaceholder } from "@/components/page-placeholder";

export const metadata = { title: "Customers" };

export default function CustomersPage() {
  const item = NAV_ITEMS.find((i) => i.href === "/customers")!;
  return <PagePlaceholder title={item.label} icon={item.icon} />;
}
