import { getSession } from "@/lib/auth";
import { listCategories } from "@/lib/stock";
import { ItemForm } from "../item-form";

export const metadata = { title: "Add item" };

export default async function NewItemPage() {
  const { profile } = await getSession();
  if (!profile) return null;
  const categories = await listCategories(profile.shopId);

  return (
    <div className="flex flex-col gap-4">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Add item</h1>
        <p className="text-sm text-muted-foreground">The tag number is given automatically when you save.</p>
      </div>
      <ItemForm
        shopId={profile.shopId}
        isOwner={profile.role === "owner"}
        itemId={null}
        photoUrl={null}
        categories={categories}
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
