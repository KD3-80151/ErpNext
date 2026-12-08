import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { getSession } from "@/lib/auth";
import { LogoUploader } from "./logo-uploader";
import { SettingsForm } from "./settings-form";

export const metadata = { title: "Settings" };

export default async function SettingsPage() {
  const { profile, shop } = await getSession();
  if (!profile || !shop) return null;
  const isOwner = profile.role === "owner";

  return (
    <div className="flex flex-col gap-6">
      <h1 className="text-2xl font-semibold tracking-tight">Settings</h1>
      {!isOwner && (
        <p className="rounded-lg border bg-background p-3 text-sm text-muted-foreground">
          Only the owner can change settings. You can view them here.
        </p>
      )}

      <Card>
        <CardHeader>
          <CardTitle>Shop logo</CardTitle>
          <CardDescription>Shown on bills and catalogues. Any image; it is resized automatically.</CardDescription>
        </CardHeader>
        <CardContent>
          {isOwner ? (
            <LogoUploader shopId={shop.id} logoUrl={shop.logoUrl} />
          ) : shop.logoUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={shop.logoUrl} alt="Shop logo" className="size-24 object-contain" />
          ) : (
            <p className="text-sm text-muted-foreground">No logo uploaded.</p>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Shop details</CardTitle>
          <CardDescription>Printed on invoices and used for GST.</CardDescription>
        </CardHeader>
        <CardContent>
          <SettingsForm
            key={shop.updatedAt.toISOString()}
            readOnly={!isOwner}
            shop={{
              name: shop.name,
              address: shop.address,
              phone: shop.phone,
              gstin: shop.gstin,
              state: shop.state,
              invoicePrefix: shop.invoicePrefix,
              gstPercent: shop.gstPercent,
            }}
          />
        </CardContent>
      </Card>
    </div>
  );
}
