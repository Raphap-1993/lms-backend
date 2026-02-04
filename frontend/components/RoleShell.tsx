import Link from "next/link";
import type { ReactNode } from "react";

import { LogoutButton } from "@/components/LogoutButton";
import { RoleSidebarNav, type RoleNavigationLink } from "@/components/RoleSidebarNav";

type RoleShellProps = {
  title: string;
  subtitle: string;
  links: RoleNavigationLink[];
  quickLinks?: RoleNavigationLink[];
  roleDescription?: string;
  children: ReactNode;
};

export function RoleShell({
  title,
  subtitle,
  links,
  quickLinks = [],
  roleDescription = "Simple and direct navigation for your role.",
  children
}: RoleShellProps) {
  return (
    <div className="mx-auto w-full max-w-7xl px-4 py-4 sm:px-6 lg:px-8">
      <div className="grid gap-4 lg:grid-cols-[240px_minmax(0,1fr)]">
        <aside className="hidden rounded-2xl border border-white/70 bg-white/85 p-4 shadow-soft backdrop-blur lg:block lg:sticky lg:top-4 lg:self-start">
          <p className="text-xs uppercase tracking-[0.16em] text-ink-500">{subtitle}</p>
          <h2 className="mt-2 text-2xl font-semibold text-ink-900">Workspace</h2>
          <p className="mt-2 text-sm text-ink-500">{roleDescription}</p>
          <RoleSidebarNav links={links} title="Main menu" />
          {quickLinks.length > 0 && <RoleSidebarNav links={quickLinks} title="Quick actions" />}
          <div className="mt-6">
            <LogoutButton />
          </div>
        </aside>

        <div>
          <header className="rounded-2xl border border-white/70 bg-white/85 p-4 shadow-soft backdrop-blur sm:p-5">
            <div className="flex flex-col gap-4 xl:flex-row xl:items-end xl:justify-between">
              <div>
                <p className="text-xs uppercase tracking-[0.16em] text-ink-500">{subtitle}</p>
                <h1 className="mt-2 text-3xl font-semibold text-ink-900">{title}</h1>
                <p className="mt-2 text-sm text-ink-500">
                  Aya Healing Retreats LMS - practical, minimal and focused on learning progress.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2 lg:hidden">
                {links.map((link) => (
                  <Link
                    key={link.href}
                    href={link.href}
                    className="inline-flex items-center rounded-xl border border-surface-200 bg-white/80 px-3 py-2 text-sm font-medium text-ink-700 transition hover:bg-surface-100"
                  >
                    {link.label}
                  </Link>
                ))}
                <LogoutButton />
              </div>
            </div>
          </header>
          <main className="mt-5">{children}</main>
        </div>
      </div>
    </div>
  );
}
