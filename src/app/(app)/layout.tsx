import { redirect } from "next/navigation";
import Link from "next/link";
import { getStaffUser } from "@/lib/auth";
import { SignOutButton } from "@/components/sign-out-button";
import { NavLinks } from "@/components/nav-links";

export default async function AppLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const staffUser = await getStaffUser();

  if (staffUser === null) redirect("/login");
  if (staffUser === "unauthorized") redirect("/not-authorized");

  return (
    <div className="flex min-h-screen flex-col">
      <header className="border-b border-gray-200 bg-white">
        <div className="mx-auto flex max-w-5xl items-center justify-between px-4 py-3">
          <div className="flex items-center gap-6">
            <Link href="/entry" className="font-semibold text-gray-900">
              DIGI-TEC Staff
            </Link>
            <NavLinks role={staffUser.role} />
          </div>
          <div className="flex items-center gap-3 text-sm text-gray-600">
            <span>
              {staffUser.name} <span className="text-gray-400">·</span>{" "}
              <span className="capitalize">{staffUser.role}</span>
            </span>
            <SignOutButton />
          </div>
        </div>
      </header>
      <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-6">{children}</main>
    </div>
  );
}
