"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

type NavigationLink = {
  href: string;
  label: string;
};

type RoleSidebarNavProps = {
  links: NavigationLink[];
};

function isActive(pathname: string, href: string): boolean {
  return pathname === href || pathname.startsWith(`${href}/`);
}

export function RoleSidebarNav({ links }: RoleSidebarNavProps) {
  const pathname = usePathname();

  return (
    <nav className="mt-6 space-y-2">
      <p className="px-2 text-xs uppercase tracking-[0.14em] text-ink-500">Menu</p>
      {links.map((link) => {
        const active = isActive(pathname, link.href);
        return (
          <Link
            key={link.href}
            href={link.href}
            className={`flex items-center rounded-xl border px-3 py-2 text-sm font-medium transition ${
              active
                ? "border-brand-300 bg-brand-100 text-brand-700"
                : "border-transparent bg-white/70 text-ink-700 hover:border-surface-200 hover:bg-surface-100"
            }`}
            aria-current={active ? "page" : undefined}
          >
            {link.label}
          </Link>
        );
      })}
    </nav>
  );
}
