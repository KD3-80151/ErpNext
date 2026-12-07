import { NAV_ITEMS } from "@/lib/nav";
import { PagePlaceholder } from "@/components/page-placeholder";

export const metadata = { title: "Settings" };

export default function SettingsPage() {
  const item = NAV_ITEMS.find((i) => i.href === "/settings")!;
  return <PagePlaceholder title={item.label} icon={item.icon} />;
}
