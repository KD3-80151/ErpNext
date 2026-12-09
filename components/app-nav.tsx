"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { LogOut, Menu, Plus } from "lucide-react";
import { cn } from "@/lib/utils";
import { BOTTOM_NAV_HREFS, BrandIcon, NAV_ITEMS } from "@/lib/nav";
import { logout } from "@/app/auth/actions";
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { LanguageToggle, useT } from "@/components/language";

type Props = { shopName: string; userName: string; role: "owner" | "staff"; logoUrl: string | null };

/** Menu items this person may use (staff do not see owner-only pages). */
const itemsFor = (role: "owner" | "staff") => NAV_ITEMS.filter((i) => !i.ownerOnly || role === "owner");

function isActive(pathname: string, href: string) {
  return pathname === href || pathname.startsWith(href + "/");
}

function ShopMark({ logoUrl, className }: { logoUrl: string | null; className?: string }) {
  return (
    <div className={cn("flex shrink-0 items-center justify-center overflow-hidden rounded-xl bg-gold-soft", className)}>
      {logoUrl ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={logoUrl} alt="" className="size-full object-contain" />
      ) : (
        <BrandIcon className="size-1/2 text-[oklch(0.55_0.12_70)]" />
      )}
    </div>
  );
}

/** Left sidebar for tablets/desktops (md and up). */
export function Sidebar({ shopName, userName, role, logoUrl }: Props) {
  const pathname = usePathname();
  const t = useT();
  return (
    <aside className="sticky top-0 hidden h-dvh w-64 shrink-0 flex-col bg-sidebar text-sidebar-foreground md:flex">
      <div className="flex items-center gap-3 px-5 pt-6 pb-5">
        <ShopMark logoUrl={logoUrl} className="size-11" />
        <div className="min-w-0">
          <p className="truncate font-semibold text-sidebar-accent-foreground">{shopName}</p>
          <p className="truncate text-xs text-sidebar-foreground/70">
            {userName} · {t(role === "owner" ? "Owner" : "Staff")}
          </p>
        </div>
      </div>

      <div className="px-4 pb-4">
        <Link
          href="/billing/new"
          className="flex h-11 items-center justify-center gap-2 rounded-xl bg-sidebar-primary font-semibold text-sidebar-primary-foreground shadow-sm transition hover:brightness-105"
        >
          <Plus className="size-5" /> {t("New bill")}
        </Link>
      </div>

      <nav className="flex flex-1 flex-col gap-0.5 overflow-y-auto px-3">
        {itemsFor(role).map(({ href, label, icon: Icon }) => {
          const active = isActive(pathname, href);
          return (
            <Link
              key={href}
              href={href}
              className={cn(
                "relative flex h-10 items-center gap-3 rounded-xl px-3 text-sm font-medium transition-colors",
                active
                  ? "bg-sidebar-accent text-sidebar-accent-foreground"
                  : "text-sidebar-foreground/80 hover:bg-sidebar-accent/60 hover:text-sidebar-accent-foreground",
              )}
            >
              {active && <span className="absolute inset-y-2 left-0 w-1 rounded-full bg-sidebar-primary" />}
              <Icon className={cn("size-[18px]", active && "text-sidebar-primary")} />
              {t(label)}
            </Link>
          );
        })}
      </nav>

      <div className="border-t border-sidebar-border p-3 pb-0">
        <LanguageToggle className="text-sidebar-foreground/80 hover:bg-sidebar-accent/60 hover:text-sidebar-accent-foreground" />
      </div>
      <form action={logout} className="p-3 pt-0">
        <button
          type="submit"
          className="flex h-10 w-full items-center gap-3 rounded-xl px-3 text-sm text-sidebar-foreground/80 hover:bg-sidebar-accent/60 hover:text-sidebar-accent-foreground"
        >
          <LogOut className="size-[18px]" /> {t("Log out")}
        </button>
      </form>
    </aside>
  );
}

/** Top bar + bottom tab bar for phones (below md). */
export function MobileNav({ shopName, userName, role, logoUrl }: Props) {
  const pathname = usePathname();
  const t = useT();
  const [open, setOpen] = useState(false);
  const [left, right] = [BOTTOM_NAV_HREFS.slice(0, 2), BOTTOM_NAV_HREFS.slice(2)];
  const item = (href: string) => NAV_ITEMS.find((i) => i.href === href)!;
  const moreActive = !BOTTOM_NAV_HREFS.some((h) => isActive(pathname, h)) && !isActive(pathname, "/billing");

  const tab = (href: string) => {
    const { label, icon: Icon } = item(href);
    const active = isActive(pathname, href);
    return (
      <Link
        key={href}
        href={href}
        className={cn(
          "flex flex-col items-center justify-center gap-0.5 text-[11px] font-medium",
          active ? "text-primary" : "text-muted-foreground",
        )}
      >
        <span className={cn("flex h-7 w-12 items-center justify-center rounded-full", active && "bg-primary/10")}>
          <Icon className="size-5" />
        </span>
        {t(label)}
      </Link>
    );
  };

  return (
    <>
      <header className="sticky top-0 z-40 flex h-14 items-center gap-3 border-b bg-background/90 px-4 backdrop-blur md:hidden">
        <ShopMark logoUrl={logoUrl} className="size-9" />
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-semibold">{shopName}</p>
          <p className="truncate text-[11px] text-muted-foreground">
            {userName} · {t(role === "owner" ? "Owner" : "Staff")}
          </p>
        </div>
      </header>

      <nav className="fixed inset-x-0 bottom-0 z-40 border-t bg-card/95 pb-[env(safe-area-inset-bottom)] shadow-[0_-4px_16px_oklch(0.3_0.04_40/0.06)] backdrop-blur md:hidden">
        <div className="grid h-16 grid-cols-5">
          {left.map(tab)}
          <div className="flex items-start justify-center">
            <Link
              href="/billing/new"
              aria-label="New bill"
              className="-mt-5 flex size-14 flex-col items-center justify-center rounded-2xl bg-primary text-primary-foreground shadow-lg shadow-primary/30 ring-4 ring-background active:scale-95"
            >
              <Plus className="size-6" />
              <span className="text-[10px] font-semibold leading-none">{t("Bill")}</span>
            </Link>
          </div>
          {right.slice(0, 1).map(tab)}
          <Sheet open={open} onOpenChange={setOpen}>
            <SheetTrigger
              className={cn(
                "flex flex-col items-center justify-center gap-0.5 text-[11px] font-medium",
                moreActive ? "text-primary" : "text-muted-foreground",
              )}
            >
              <span className={cn("flex h-7 w-12 items-center justify-center rounded-full", moreActive && "bg-primary/10")}>
                <Menu className="size-5" />
              </span>
              {t("More")}
            </SheetTrigger>
            <SheetContent side="bottom" className="max-h-[85dvh] overflow-y-auto rounded-t-3xl pb-[calc(1rem+env(safe-area-inset-bottom))]">
              <SheetHeader>
                <SheetTitle>{t("Menu")}</SheetTitle>
              </SheetHeader>
              <div className="grid grid-cols-3 gap-2 px-4">
                {itemsFor(role).map(({ href, label, icon: Icon }) => (
                  <Link
                    key={href}
                    href={href}
                    onClick={() => setOpen(false)}
                    className={cn(
                      "flex flex-col items-center gap-2 rounded-2xl border p-3 text-xs font-medium",
                      isActive(pathname, href) ? "border-primary/30 bg-primary/5 text-primary" : "bg-card",
                    )}
                  >
                    <Icon className="size-5" />
                    {t(label)}
                  </Link>
                ))}
              </div>
              <div className="px-4 pt-2">
                <LanguageToggle className="justify-center rounded-xl border text-muted-foreground" />
              </div>
              <form action={logout} className="px-4 pt-2">
                <button
                  type="submit"
                  className="flex h-11 w-full items-center justify-center gap-2 rounded-xl border text-sm text-muted-foreground"
                >
                  <LogOut className="size-4" /> {t("Log out")}
                </button>
              </form>
            </SheetContent>
          </Sheet>
        </div>
      </nav>
    </>
  );
}
