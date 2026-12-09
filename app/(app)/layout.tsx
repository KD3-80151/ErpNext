import { MobileNav, Sidebar } from "@/components/app-nav";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { logout } from "@/app/auth/actions";
import { LanguageProvider } from "@/components/language";
import { getSession } from "@/lib/auth";
import { getLang } from "@/lib/i18n-server";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const { user, profile, shop } = await getSession();

  // Logged in but not linked to any shop (e.g. signed up after the owner).
  if (!profile || !shop) {
    return (
      <main className="flex min-h-dvh items-center justify-center bg-muted/40 p-4">
        <Card className="w-full max-w-sm">
          <CardHeader>
            <CardTitle>No shop access</CardTitle>
            <CardDescription>
              {user.email} is not linked to a shop yet. Ask the shop owner to add you as staff.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form action={logout}>
              <Button type="submit" variant="outline" className="w-full">
                Log out
              </Button>
            </form>
          </CardContent>
        </Card>
      </main>
    );
  }

  const navProps = {
    shopName: shop.name,
    userName: profile.fullName ?? user.email ?? "",
    role: profile.role,
    logoUrl: shop.logoUrl,
  };

  return (
    <LanguageProvider lang={await getLang()}>
    <div className="flex min-h-dvh bg-background">
      <Sidebar {...navProps} />
      <div className="flex min-w-0 flex-1 flex-col">
        <MobileNav {...navProps} />
        <main className="mx-auto w-full max-w-6xl flex-1 px-4 pt-4 pb-28 md:px-8 md:pt-8 md:pb-10">{children}</main>
      </div>
    </div>
    </LanguageProvider>
  );
}
