import Link from "next/link";
import type { ReactNode } from "react";

import { LogoutButton } from "@/components/LogoutButton";

type NavigationLink = {
  href: string;
  label: string;
};

type RoleShellProps = {
  title: string;
  subtitle: string;
  links: NavigationLink[];
  children: ReactNode;
};

export function RoleShell({ title, subtitle, links, children }: RoleShellProps) {
  return (
    <div className="mx-auto flex min-h-screen w-full max-w-6xl flex-col px-6 py-8">
      <header className="rounded-2xl border border-surface-200 bg-white p-5 shadow-sm">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <p className="text-xs uppercase tracking-[0.14em] text-ink-500">{subtitle}</p>
            <h1 className="mt-1 text-2xl font-semibold text-ink-900">{title}</h1>
          </div>

          <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
            <nav className="flex flex-wrap gap-2">
              {links.map((link) => (
                <Link
                  key={link.href}
                  href={link.href}
                  className="inline-flex items-center rounded-md border border-surface-200 px-3 py-2 text-sm font-medium text-ink-700 hover:bg-surface-100"
                >
                  {link.label}
                </Link>
              ))}
            </nav>
            <LogoutButton />
          </div>
        </div>
      </header>

      <main className="mt-8 flex-1">{children}</main>
    </div>
  );
}
