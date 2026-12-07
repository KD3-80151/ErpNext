"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { LogOut, Menu } from "lucide-react";
import { cn } from "@/lib/utils";
import { BOTTOM_NAV_HREFS, BrandIcon, NAV_ITEMS } from "@/lib/nav";
import { logout } from "@/app/auth/actions";
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";

type Props = { shopName: string; userName: string; role: "owner" | "staff" };

function isActive(pathname: string, href: string) {
  return pathname === href || pathname.startsWith(href + "/");
}

function LogoutButton({ className }: { className?: string }) {
  return (
    <form action={logout}>
      <button
        type="submit"
        className={cn(
          "flex w-full items-center gap-3 rounded-lg px-3 py-2 text-sm text-muted-foreground hover:bg-muted hover:text-foreground",
          className,
        )}
      >
        <LogOut className="size-4" />
        Log out
      </button>
    </form>
  );
}

function NavList({ pathname, onNavigate }: { pathname: string; onNavigate?: () => void }) {
  return (
    <nav className="flex flex-col gap-1">
      {NAV_ITEMS.map(({ href, label, icon: Icon }) => (
        <Link
          key={href}
          href={href}
          onClick={onNavigate}
          className={cn(
            "flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors",
            isActive(pathname, href)
              ? "bg-primary text-primary-foreground"
              : "text-muted-foreground hover:bg-muted hover:text-foreground",
          )}
        >
          <Icon className="size-4" />
          {label}
        </Link>
      ))}
    </nav>
  );
}

function ShopHeader({ shopName, userName, role }: Props) {
  return (
    <div className="flex items-center gap-3 px-3">
      <BrandIcon className="size-6 shrink-0 text-amber-600" />
      <div className="min-w-0">
        <p className="truncate text-sm font-semibold">{shopName}</p>
        <p className="truncate text-xs text-muted-foreground">
          {userName} · {role === "owner" ? "Owner" : "Staff"}
        </p>
      </div>
    </div>
  );
}

/** Left sidebar for tablets/desktops (md and up). */
export function Sidebar(props: Props) {
  const pathname = usePathname();
  return (
    <aside className="sticky top-0 hidden h-dvh w-60 shrink-0 flex-col gap-6 border-r bg-background py-4 md:flex">
      <ShopHeader {...props} />
      <div className="flex-1 overflow-y-auto px-2">
        <NavList pathname={pathname} />
      </div>
      <div className="px-2">
        <LogoutButton />
      </div>
    </aside>
  );
}

/** Top bar + bottom tab bar for phones (below md). */
export function MobileNav(props: Props) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const bottomItems = NAV_ITEMS.filter((i) => BOTTOM_NAV_HREFS.includes(i.href));
  const moreActive = !BOTTOM_NAV_HREFS.some((h) => isActive(pathname, h));

  return (
    <>
      <header className="sticky top-0 z-40 flex h-14 items-center border-b bg-background/95 px-1 backdrop-blur md:hidden">
        <ShopHeader {...props} />
      </header>

      <nav className="fixed inset-x-0 bottom-0 z-40 grid grid-cols-5 border-t bg-background pb-[env(safe-area-inset-bottom)] md:hidden">
        {bottomItems.map(({ href, label, icon: Icon }) => (
          <Link
            key={href}
            href={href}
            className={cn(
              "flex flex-col items-center gap-1 py-2 text-[11px] font-medium",
              isActive(pathname, href) ? "text-primary" : "text-muted-foreground",
            )}
          >
            <Icon className="size-5" />
            {label}
          </Link>
        ))}
        <Sheet open={open} onOpenChange={setOpen}>
          <SheetTrigger
            className={cn(
              "flex flex-col items-center gap-1 py-2 text-[11px] font-medium",
              moreActive ? "text-primary" : "text-muted-foreground",
            )}
          >
            <Menu className="size-5" />
            More
          </SheetTrigger>
          <SheetContent side="bottom" className="max-h-[85dvh] overflow-y-auto pb-[calc(1rem+env(safe-area-inset-bottom))]">
            <SheetHeader>
              <SheetTitle>Menu</SheetTitle>
            </SheetHeader>
            <div className="flex flex-col gap-2 px-4">
              <NavList pathname={pathname} onNavigate={() => setOpen(false)} />
              <LogoutButton />
            </div>
          </SheetContent>
        </Sheet>
      </nav>
    </>
  );
}
