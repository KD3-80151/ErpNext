import { NAV_ITEMS } from "@/lib/nav";
import { PagePlaceholder } from "@/components/page-placeholder";

export const metadata = { title: "Girvi" };

export default function GirviPage() {
  const item = NAV_ITEMS.find((i) => i.href === "/girvi")!;
  return <PagePlaceholder title={item.label} icon={item.icon} />;
}
