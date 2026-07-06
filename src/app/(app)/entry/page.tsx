import { getStaffUser } from "@/lib/auth";
import { ServiceEntryForm } from "@/components/service-entry-form";

export default async function ServiceEntryPage() {
  const staffUser = await getStaffUser();
  // Layout already redirects null/"unauthorized" — narrow the type here.
  if (staffUser === null || staffUser === "unauthorized") return null;

  return (
    <div>
      <h1 className="text-lg font-semibold text-gray-900">Service Entry</h1>
      <p className="mt-1 text-sm text-gray-500">
        Log a completed service. Loyalty points are calculated automatically.
      </p>
      <div className="mt-6">
        <ServiceEntryForm staffId={staffUser.id} />
      </div>
    </div>
  );
}
