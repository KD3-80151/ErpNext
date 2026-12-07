import { NAV_ITEMS } from "@/lib/nav";
import { PagePlaceholder } from "@/components/page-placeholder";

export const metadata = { title: "Photos" };

export default function PhotosPage() {
  const item = NAV_ITEMS.find((i) => i.href === "/photos")!;
  return <PagePlaceholder title={item.label} icon={item.icon} />;
}
