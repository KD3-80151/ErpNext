import { NAV_ITEMS } from "@/lib/nav";
import { PagePlaceholder } from "@/components/page-placeholder";

export const metadata = { title: "Billing" };

export default function BillingPage() {
  const item = NAV_ITEMS.find((i) => i.href === "/billing")!;
  return <PagePlaceholder title={item.label} icon={item.icon} />;
}
