import Link from "next/link";
import type { ReactNode } from "react";

import { LogoutButton } from "@/components/LogoutButton";
import { RoleSidebarNav, type RoleNavigationLink } from "@/components/RoleSidebarNav";
import { getUserById } from "@/lib/api";
import { getRoleCoursesPath, type AuthRole } from "@/lib/auth";

type RoleShellProps = {
  title: string;
  subtitle: string;
  links: RoleNavigationLink[];
  quickLinks?: RoleNavigationLink[];
  primaryAction?: {
    href: string;
    label: string;
  };
  searchPlaceholder?: string;
  roleDescription?: string;
  currentUserId: string;
  currentRole: AuthRole;
  profileHref: string;
  children: ReactNode;
};

export async function RoleShell({
  title,
  subtitle,
  links,
  quickLinks = [],
  primaryAction,
  searchPlaceholder = "Search courses...",
  roleDescription = "Simple and direct navigation for your role.",
  currentUserId,
  currentRole,
  profileHref,
  children
}: RoleShellProps) {
  const fallbackEmail = `${currentRole}@ayahealingretreats.com`;
  let userEmail = fallbackEmail;

  try {
    const user = await getUserById(currentUserId);
    userEmail = user.email;
  } catch {
    // Keep a stable fallback so the topbar remains usable when profile fetch fails.
  }

  const coursesHref = getRoleCoursesPath(currentRole);
  const contextualQuickLinks = quickLinks.filter((quickLink) => !links.some((link) => link.href === quickLink.href));
  const displayName = resolveDisplayName(userEmail);
  const avatarInitial = displayName.charAt(0).toUpperCase();

  return (
    <div className="mx-auto w-full max-w-7xl px-4 pb-4 sm:px-6 lg:px-8">
      <div className="sticky top-0 z-40 -mx-4 border-b border-surface-200 bg-white/95 backdrop-blur sm:-mx-6 lg:-mx-8">
        <header className="mx-auto flex w-full max-w-7xl flex-wrap items-center gap-2 px-4 py-3 sm:flex-nowrap sm:gap-3 sm:px-6 lg:px-8">
          <div className="hidden min-w-[160px] xl:block">
            <p className="text-xs uppercase tracking-[0.14em] text-ink-500">{subtitle}</p>
            <p className="mt-1 text-base font-semibold text-ink-900">{title}</p>
          </div>

          <form action={coursesHref} method="get" className="order-3 w-full sm:order-none sm:flex-1">
            <label htmlFor="workspace-search" className="sr-only">
              Search your courses
            </label>
            <input
              id="workspace-search"
              name="q"
              type="search"
              placeholder={searchPlaceholder}
              className="w-full rounded-xl border border-surface-200 bg-surface-50 px-3 py-2 text-sm text-ink-900 outline-none placeholder:text-ink-500"
            />
          </form>

          {primaryAction && (
            <Link
              href={primaryAction.href}
              className="hidden shrink-0 md:inline-flex items-center rounded-xl bg-aya-gradient px-3 py-2 text-sm font-semibold text-white shadow-float"
            >
              {primaryAction.label}
            </Link>
          )}

          <details className="group relative">
            <summary className="list-none cursor-pointer rounded-xl border border-surface-200 bg-white px-2 py-1.5 transition hover:bg-surface-50 [&::-webkit-details-marker]:hidden">
              <span className="flex items-center gap-2">
                <span className="hidden text-right sm:block">
                  <span className="block text-xs uppercase tracking-[0.1em] text-ink-500">{currentRole}</span>
                  <span className="block text-sm font-medium text-ink-900">Hi, {displayName}</span>
                </span>
                <span className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-brand-100 text-sm font-semibold text-brand-700">
                  {avatarInitial}
                </span>
              </span>
            </summary>

            <div className="absolute right-0 mt-2 hidden w-56 rounded-xl border border-surface-200 bg-white p-3 shadow-soft group-open:block">
              <p className="text-xs uppercase tracking-[0.12em] text-ink-500">{currentRole}</p>
              <p className="mt-1 truncate text-sm font-medium text-ink-900">{userEmail}</p>
              <div className="mt-3 space-y-2">
                <Link
                  href={profileHref}
                  className="inline-flex w-full items-center justify-center rounded-xl border border-surface-200 bg-white/80 px-3 py-2 text-sm font-medium text-ink-700 transition hover:bg-surface-100"
                >
                  My profile
                </Link>
                <div className="flex justify-center">
                  <LogoutButton />
                </div>
              </div>
            </div>
          </details>
        </header>

        <div className="mx-auto mt-1 flex w-full max-w-7xl items-center gap-2 overflow-x-auto px-4 pb-3 sm:px-6 lg:hidden lg:px-8">
          {primaryAction && (
            <Link
              href={primaryAction.href}
              className="inline-flex shrink-0 items-center rounded-xl bg-aya-gradient px-3 py-2 text-sm font-semibold text-white shadow-float"
            >
              {primaryAction.label}
            </Link>
          )}
          {links.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              className="inline-flex shrink-0 items-center rounded-xl border border-surface-200 bg-white/85 px-3 py-2 text-sm font-medium text-ink-700 transition hover:bg-surface-100"
            >
              {link.label}
            </Link>
          ))}
        </div>
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-[240px_minmax(0,1fr)]">
        <aside className="hidden rounded-2xl border border-white/70 bg-white/85 p-4 shadow-soft backdrop-blur lg:block lg:sticky lg:top-20 lg:self-start">
          <p className="text-xs uppercase tracking-[0.16em] text-ink-500">{subtitle}</p>
          <h2 className="mt-2 text-2xl font-semibold text-ink-900">Workspace</h2>
          <p className="mt-2 text-sm text-ink-500">{roleDescription}</p>
          <RoleSidebarNav links={links} title="Main menu" />
          {contextualQuickLinks.length > 0 && <RoleSidebarNav links={contextualQuickLinks} title="Quick actions" />}
        </aside>

        <div>
          <header className="rounded-2xl border border-white/70 bg-white/85 p-4 shadow-soft backdrop-blur">
            <p className="text-xs uppercase tracking-[0.16em] text-ink-500">{subtitle}</p>
            <h1 className="mt-1.5 text-2xl font-semibold text-ink-900">{title}</h1>
            <p className="mt-1 text-sm text-ink-500">
              Aya Healing Retreats LMS - practical, minimal and focused on learning progress.
            </p>
          </header>
          <main className="mt-4">{children}</main>
        </div>
      </div>
    </div>
  );
}

function resolveDisplayName(email: string): string {
  const localPart = email.split("@")[0] ?? "User";
  const normalized = localPart
    .replace(/[._-]+/g, " ")
    .trim()
    .split(" ")
    .filter(Boolean)
    .map((token) => token.charAt(0).toUpperCase() + token.slice(1))
    .join(" ");

  return normalized || "User";
}
