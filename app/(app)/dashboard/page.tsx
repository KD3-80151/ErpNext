import { TodayRates } from "@/components/today-rates";
import { getSession } from "@/lib/auth";
import { todayIST } from "@/lib/date";
import { getRatesForDate } from "@/lib/rates";

export const metadata = { title: "Dashboard" };

export default async function DashboardPage() {
  const { profile, shop } = await getSession();
  if (!profile || !shop) return null;
  const today = todayIST();
  const rates = await getRatesForDate(profile.shopId, today);

  return (
    <div className="flex flex-col gap-6">
      <h1 className="text-2xl font-semibold tracking-tight">Dashboard</h1>
      <TodayRates date={today} rates={rates} isOwner={profile.role === "owner"} />
    </div>
  );
}
