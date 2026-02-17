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
  variant?: "default" | "student_aya";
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

export function RoleSidebarNav({ links, title = "Menu", variant = "default" }: RoleSidebarNavProps) {
  const pathname = usePathname();
  const isStudentAya = variant === "student_aya";

  return (
    <nav className="mt-6 space-y-2">
      <p
        className={`px-2 text-xs uppercase tracking-[0.14em] ${
          isStudentAya ? "text-[#6d8578]" : "text-ink-500"
        }`}
      >
        {title}
      </p>
      {links.map((link) => {
        const active = isActive(pathname, link.href);
        return (
          <Link
            key={link.href}
            href={link.href}
            className={`block rounded-xl border px-3 py-2 transition ${
              isStudentAya
                ? active
                  ? "border-[#9ad7b6] bg-[#d7f0e3] text-[#1f5c3e]"
                  : "border-transparent bg-white/80 text-[#325147] hover:border-[#d4e5da] hover:bg-[#f1f8f3]"
                : active
                  ? "border-brand-300 bg-brand-100 text-brand-700"
                  : "border-transparent bg-white/70 text-ink-700 hover:border-surface-200 hover:bg-surface-100"
            }`}
            aria-current={active ? "page" : undefined}
          >
            <p className="text-sm font-medium">{link.label}</p>
            {link.description && (
              <p
                className={`mt-0.5 text-xs ${
                  isStudentAya
                    ? active
                      ? "text-[#2f6a52]"
                      : "text-[#6e857a]"
                    : active
                      ? "text-brand-700"
                      : "text-ink-500"
                }`}
              >
                {link.description}
              </p>
            )}
          </Link>
        );
      })}
    </nav>
  );
}
