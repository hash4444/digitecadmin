import { redirect } from "next/navigation";
import { getStaffUser } from "@/lib/auth";
import { RewardsManager } from "@/components/rewards-manager";

export default async function RewardsPage() {
  const staffUser = await getStaffUser();
  if (staffUser === null || staffUser === "unauthorized") return null;
  if (staffUser.role !== "manager") redirect("/entry");

  return (
    <div>
      <h1 className="text-lg font-semibold text-gray-900">Rewards</h1>
      <p className="mt-1 text-sm text-gray-500">
        Manage the rewards catalog, fulfill redemptions, and log manual point adjustments.
      </p>
      <div className="mt-6">
        <RewardsManager />
      </div>
    </div>
  );
}
