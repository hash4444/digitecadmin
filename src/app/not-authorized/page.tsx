import { redirect } from "next/navigation";
import { getStaffUser } from "@/lib/auth";
import { SignOutButton } from "@/components/sign-out-button";

export default async function NotAuthorizedPage() {
  const staffUser = await getStaffUser();

  // If this auth user does have a staff_users row (or isn't logged in at
  // all), this page doesn't apply to them.
  if (staffUser === null) redirect("/login");
  if (staffUser !== "unauthorized") redirect("/entry");

  return (
    <div className="flex flex-1 items-center justify-center px-4">
      <div className="w-full max-w-md rounded-lg border border-gray-200 bg-white p-6 text-center shadow-sm">
        <h1 className="text-lg font-semibold text-gray-900">Not authorized</h1>
        <p className="mt-2 text-sm text-gray-600">
          Your account signed in successfully, but it isn&apos;t linked to a staff
          profile in DIGI-TEC yet. Ask a manager to add you as a staff user, then
          try again.
        </p>
        <div className="mt-4">
          <SignOutButton className="text-sm font-medium text-blue-600 hover:text-blue-700" />
        </div>
      </div>
    </div>
  );
}
