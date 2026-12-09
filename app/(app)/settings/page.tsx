import { DatabaseBackup } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { getSession } from "@/lib/auth";
import { getLabelSettings } from "@/lib/label";
import { getInvoiceTerms } from "@/lib/invoice-terms";
import { getCustomPurities } from "@/lib/purity";
import { CustomPuritiesForm } from "./custom-purities-form";
import { LabelForm } from "./label-form";
import { TermsForm } from "./terms-form";
import { LogoUploader } from "./logo-uploader";
import { PasswordForm } from "./password-form";
import { SettingsForm } from "./settings-form";
import { staffList } from "./staff-actions";
import { StaffPanel } from "./staff-panel";

export const metadata = { title: "Settings" };

export default async function SettingsPage() {
  const { user, profile, shop } = await getSession();
  if (!profile || !shop) return null;
  const isOwner = profile.role === "owner";
  const members = isOwner ? await staffList() : [];

  return (
    <div className="flex flex-col gap-6">
      <h1 className="text-2xl font-bold tracking-tight md:text-3xl">Settings</h1>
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

      <Card>
        <CardHeader>
          <CardTitle>Your own gold purities</CardTitle>
          <CardDescription>
            For jewellery you make yourself, like 60% gold. These appear in the purity list for items and bills.
            The rate is worked out from today&apos;s 24K rate (60% of 24K).
          </CardDescription>
        </CardHeader>
        <CardContent>
          <CustomPuritiesForm
            key={shop.updatedAt.toISOString()}
            initial={getCustomPurities(shop.settings)}
            readOnly={!isOwner}
          />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Invoice terms</CardTitle>
          <CardDescription>Printed at the bottom of every bill. One point per line.</CardDescription>
        </CardHeader>
        <CardContent>
          <TermsForm key={shop.updatedAt.toISOString()} terms={getInvoiceTerms(shop.settings)} readOnly={!isOwner} />
        </CardContent>
      </Card>

      {isOwner && (
        <Card>
          <CardHeader>
            <CardTitle>Staff</CardTitle>
            <CardDescription>Give each person their own login. You set a starting password and tell them; they can change it.</CardDescription>
          </CardHeader>
          <CardContent>
            <StaffPanel members={members} myId={user.id} />
          </CardContent>
        </Card>
      )}

      <Card>
        <CardHeader>
          <CardTitle>My password</CardTitle>
          <CardDescription>{user.email}</CardDescription>
        </CardHeader>
        <CardContent>
          <PasswordForm />
        </CardContent>
      </Card>

      {isOwner && (
        <Card>
          <CardHeader>
            <CardTitle>Backup</CardTitle>
            <CardDescription>
              Download all your shop&apos;s data (bills, stock, customers, rates, expenses…) as one zip file. Keep a copy
              every week, for example in Google Drive.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <a href="/settings/backup" className={buttonVariants({ variant: "outline", size: "lg" })}>
              <DatabaseBackup /> Download backup
            </a>
          </CardContent>
        </Card>
      )}

      <Card>
        <CardHeader>
          <CardTitle>Tag labels</CardTitle>
          <CardDescription>Match the size of the labels in your printer. Default is 50 × 25 mm.</CardDescription>
        </CardHeader>
        <CardContent>
          <LabelForm
            key={shop.updatedAt.toISOString()}
            readOnly={!isOwner}
            label={getLabelSettings(shop.settings, shop.name)}
          />
        </CardContent>
      </Card>
    </div>
  );
}
