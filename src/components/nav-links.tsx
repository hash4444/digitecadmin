"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const links = [
  { href: "/entry", label: "Service Entry" },
  { href: "/customers", label: "Customers" },
  { href: "/rewards", label: "Rewards", managerOnly: true },
];

export function NavLinks({ role }: { role: "entry" | "manager" }) {
  const pathname = usePathname();

  return (
    <nav className="flex gap-4 text-sm">
      {links
        .filter((link) => !link.managerOnly || role === "manager")
        .map((link) => {
          const active = pathname.startsWith(link.href);
          return (
            <Link
              key={link.href}
              href={link.href}
              className={
                active
                  ? "font-medium text-blue-600"
                  : "text-gray-500 hover:text-gray-900"
              }
            >
              {link.label}
            </Link>
          );
        })}
    </nav>
  );
}
