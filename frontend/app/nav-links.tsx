"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const links = [
  { href: "/", label: "Broneeri" },
  { href: "/broneeringud/sari", label: "Korduv broneering" },
  { href: "/broneeringud/minu", label: "Minu broneeringud" },
  { href: "/broneeringud", label: "Ülevaade" },
];

export function NavLinks({ isAdmin }: { isAdmin: boolean }) {
  const pathname = usePathname();
  const items = isAdmin ? [...links, { href: "/haldus", label: "Haldus" }] : links;
  return (
    <nav aria-label="Peamenüü">
      <ul className="flex flex-wrap gap-x-4 gap-y-2">
        {items.map(({ href, label }) => {
          // The change history page belongs to admin, so Haldus stays marked there.
          const current = pathname === href || (href === "/haldus" && pathname.startsWith("/haldus/"));
          return (
            <li key={href}>
              {/* Marked by weight and underline as well as colour, so it does not rely on colour alone. */}
              <Link
                href={href}
                aria-current={current ? "page" : undefined}
                className={current ? "font-semibold text-accent underline underline-offset-4" : "hover:underline"}
              >
                {label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
