import { getSession } from "@/lib/auth";
import { CustomerForm } from "../customer-form";

export const metadata = { title: "Add customer" };

export default async function NewCustomerPage() {
  const { shop } = await getSession();
  if (!shop) return null;

  return (
    <div className="flex flex-col gap-4">
      <h1 className="text-2xl font-bold tracking-tight md:text-3xl">Add customer</h1>
      <CustomerForm
        customerId={null}
        initial={{
          name: "",
          phone: "",
          address: "",
          state: shop.state ?? "", // most customers are from the shop's own state
          pan: "",
          aadhaarLast4: "",
          dob: "",
          anniversary: "",
          notes: "",
        }}
      />
    </div>
  );
}
