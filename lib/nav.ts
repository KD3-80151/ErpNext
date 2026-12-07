import {
  BarChart3,
  Gem,
  Camera,
  HandCoins,
  LayoutDashboard,
  Package,
  ReceiptIndianRupee,
  Settings,
  TrendingUp,
  Users,
  type LucideIcon,
} from "lucide-react";

export type NavItem = { href: string; label: string; icon: LucideIcon };

export const NAV_ITEMS: NavItem[] = [
  { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { href: "/rates", label: "Rates", icon: TrendingUp },
  { href: "/stock", label: "Stock", icon: Package },
  { href: "/billing", label: "Billing", icon: ReceiptIndianRupee },
  { href: "/customers", label: "Customers", icon: Users },
  { href: "/girvi", label: "Girvi", icon: HandCoins },
  { href: "/photos", label: "Photos", icon: Camera },
  { href: "/reports", label: "Reports", icon: BarChart3 },
  { href: "/settings", label: "Settings", icon: Settings },
];

// Shown directly in the phone bottom bar; the rest go under "More".
export const BOTTOM_NAV_HREFS = ["/dashboard", "/billing", "/stock", "/customers"];

export const BrandIcon = Gem;
