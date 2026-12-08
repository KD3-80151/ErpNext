import { notFound } from "next/navigation";
import { getSession } from "@/lib/auth";
import { getCustomer } from "@/lib/customers";
import { CustomerForm } from "../../customer-form";

export const metadata = { title: "Edit customer" };

export default async function EditCustomerPage({ params }: { params: Promise<{ id: string }> }) {
  const { profile } = await getSession();
  if (!profile) return null;
  const { id } = await params;
  const c = await getCustomer(profile.shopId, id);
  if (!c) notFound();

  return (
    <div className="flex flex-col gap-4">
      <h1 className="text-2xl font-bold tracking-tight md:text-3xl">Edit customer</h1>
      <CustomerForm
        key={c.updatedAt.toISOString()}
        customerId={c.id}
        initial={{
          name: c.name,
          phone: c.phone,
          address: c.address ?? "",
          state: c.state ?? "",
          pan: c.pan ?? "",
          aadhaarLast4: c.aadhaarLast4 ?? "",
          dob: c.dob ?? "",
          anniversary: c.anniversary ?? "",
          notes: c.notes ?? "",
        }}
      />
    </div>
  );
}
