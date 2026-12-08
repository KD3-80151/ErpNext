import { PageHeader } from "@/components/page-header";
import { getSession } from "@/lib/auth";
import { stockForCatalogue } from "@/lib/catalogues";
import { listCategories } from "@/lib/stock";
import { CatalogueForm } from "./catalogue-form";

export const metadata = { title: "New catalogue" };

export default async function NewCataloguePage() {
  const { profile } = await getSession();
  if (!profile) return null;
  const [stock, categories] = await Promise.all([stockForCatalogue(profile.shopId), listCategories(profile.shopId)]);
  return (
    <div className="flex flex-col gap-5">
      <PageHeader title="New catalogue" back={{ href: "/catalogues", label: "Catalogues" }} />
      <CatalogueForm stock={stock} categories={categories.map((c) => ({ id: c.id, name: c.name }))} />
    </div>
  );
}
