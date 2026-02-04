"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

export type RoleNavigationLink = {
  href: string;
  label: string;
  description?: string;
};

type RoleSidebarNavProps = {
  links: RoleNavigationLink[];
  title?: string;
};

function isActive(pathname: string, href: string): boolean {
  if (pathname === href) {
    return true;
  }

  const isOverviewRoute = href === "/dashboard" || href.endsWith("/dashboard");
  if (isOverviewRoute) {
    return false;
  }

  return pathname.startsWith(`${href}/`);
}

export function RoleSidebarNav({ links, title = "Menu" }: RoleSidebarNavProps) {
  const pathname = usePathname();

  return (
    <nav className="mt-6 space-y-2">
      <p className="px-2 text-xs uppercase tracking-[0.14em] text-ink-500">{title}</p>
      {links.map((link) => {
        const active = isActive(pathname, link.href);
        return (
          <Link
            key={link.href}
            href={link.href}
            className={`block rounded-xl border px-3 py-2 transition ${
              active
                ? "border-brand-300 bg-brand-100 text-brand-700"
                : "border-transparent bg-white/70 text-ink-700 hover:border-surface-200 hover:bg-surface-100"
            }`}
            aria-current={active ? "page" : undefined}
          >
            <p className="text-sm font-medium">{link.label}</p>
            {link.description && <p className={`mt-0.5 text-xs ${active ? "text-brand-700" : "text-ink-500"}`}>{link.description}</p>}
          </Link>
        );
      })}
    </nav>
  );
}
