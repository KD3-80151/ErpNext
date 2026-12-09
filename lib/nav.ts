import {
  BarChart3,
  BookImage,
  History,
  Inbox,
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

export type NavItem = { href: string; label: string; icon: LucideIcon; ownerOnly?: boolean };

export const NAV_ITEMS: NavItem[] = [
  { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { href: "/rates", label: "Rates", icon: TrendingUp },
  { href: "/stock", label: "Stock", icon: Package },
  { href: "/billing", label: "Bills", icon: ReceiptIndianRupee },
  { href: "/customers", label: "Customers", icon: Users },
  { href: "/girvi", label: "Girvi", icon: HandCoins },
  { href: "/photos", label: "Photos", icon: Camera },
  { href: "/catalogues", label: "Catalogues", icon: BookImage },
  { href: "/reports", label: "Reports", icon: BarChart3, ownerOnly: true },
  { href: "/activity", label: "Activity", icon: History, ownerOnly: true },
  { href: "/enquiries", label: "Enquiries", icon: Inbox, ownerOnly: true },
  { href: "/settings", label: "Settings", icon: Settings },
];

// Phone bottom bar: two tabs, the New bill button, one tab, then "More".
export const BOTTOM_NAV_HREFS = ["/dashboard", "/stock", "/billing"];

export const BrandIcon = Gem;
