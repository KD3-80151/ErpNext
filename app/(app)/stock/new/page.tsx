import { getSession } from "@/lib/auth";
import { getCustomPurities } from "@/lib/purity";
import { listCategories } from "@/lib/stock";
import { ItemForm } from "../item-form";

export const metadata = { title: "Add item" };

export default async function NewItemPage() {
  const { profile, shop } = await getSession();
  if (!profile || !shop) return null;
  const categories = await listCategories(profile.shopId);

  return (
    <div className="flex flex-col gap-4">
      <div>
        <h1 className="text-2xl font-bold tracking-tight md:text-3xl">Add item</h1>
        <p className="text-sm text-muted-foreground">The tag number is given automatically when you save.</p>
      </div>
      <ItemForm
        shopId={profile.shopId}
        isOwner={profile.role === "owner"}
        itemId={null}
        photoUrl={null}
        categories={categories}
        customPurities={getCustomPurities(shop.settings)}
        initial={{
          name: "",
          categoryId: "",
          metal: "gold",
          purity: "22K",
          grossWt: "",
          stoneWt: "",
          huid: "",
          makingType: "per_gram",
          makingValue: "",
          stoneCharges: "",
          otherCharges: "",
          status: "in_stock",
          supplier: "",
          purchaseCost: "",
          notes: "",
        }}
      />
    </div>
  );
}
