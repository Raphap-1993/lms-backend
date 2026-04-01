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
  theme?: "default" | "student_aya";
  primaryAction?: {
    href: string;
    label: string;
  };
  searchPlaceholder?: string;
  roleDescription?: string;
  currentUserId: string;
  currentRole: AuthRole;
  profileHref: string;
  settingsHref?: string;
  children: ReactNode;
};

export async function RoleShell({
  title,
  subtitle,
  links,
  quickLinks = [],
  theme = "default",
  primaryAction,
  searchPlaceholder = "Search courses...",
  roleDescription = "Simple and direct navigation for your role.",
  currentUserId,
  currentRole,
  profileHref,
  settingsHref,
  children
}: RoleShellProps) {
  const isStudentAya = theme === "student_aya";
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
    <div
      className={`mx-auto w-full px-3 pb-4 sm:px-6 lg:px-8 ${
        isStudentAya ? "max-w-[1220px] pt-5" : "max-w-7xl"
      }`}
    >
      <div className="sticky top-2 z-40 sm:top-3">
        <div
          className={`p-2 ${
            isStudentAya
              ? "rounded-[24px] border border-[#cfe3d6] bg-white/95 shadow-[0_18px_40px_rgba(28,71,53,0.11)]"
              : "rounded-2xl border border-white/70 bg-white/90 shadow-soft backdrop-blur"
          }`}
        >
          <header
            className={`flex w-full flex-wrap items-center gap-2 px-3 py-2 sm:flex-nowrap sm:gap-3 sm:px-4 lg:px-5 ${
              isStudentAya
                ? "rounded-2xl border border-[#d7e8de] bg-[#f8fcf9]"
                : "rounded-xl border border-surface-200/80 bg-white/90"
            }`}
          >
            <form action={coursesHref} method="get" className="order-3 w-full sm:order-none sm:flex-1">
              <label htmlFor="workspace-search" className="sr-only">
                Search your courses
              </label>
              <input
                id="workspace-search"
                name="q"
                type="search"
                placeholder={searchPlaceholder}
                className={`w-full rounded-xl px-3 py-2 text-sm outline-none ${
                  isStudentAya
                    ? "border border-[#d1e3d9] bg-white text-[#173f35] placeholder:text-[#7f9589]"
                    : "border border-surface-200 bg-surface-50 text-ink-900 placeholder:text-ink-500"
                }`}
              />
            </form>

            {primaryAction && (
              <Link
                href={primaryAction.href}
                className={`hidden shrink-0 items-center rounded-xl px-3 py-2 text-sm font-semibold text-white md:inline-flex ${
                  isStudentAya
                    ? "bg-[#1f5c0c] shadow-[0_14px_26px_rgba(31,92,12,0.25)] hover:bg-[#184709]"
                    : "bg-aya-gradient shadow-float"
                }`}
              >
                {primaryAction.label}
              </Link>
            )}

            <details className="group relative">
              <summary
                className={`list-none cursor-pointer rounded-xl px-2 py-1.5 transition [&::-webkit-details-marker]:hidden ${
                  isStudentAya
                    ? "border border-[#d1e3d9] bg-white hover:bg-[#f4faf6]"
                    : "border border-surface-200 bg-white hover:bg-surface-50"
                }`}
              >
                <span className="flex items-center gap-2">
                  <span className="hidden text-right sm:block">
                    <span className={`block text-xs uppercase tracking-[0.1em] ${isStudentAya ? "text-[#6d8478]" : "text-ink-500"}`}>
                      {currentRole}
                    </span>
                    <span className={`block text-sm font-medium ${isStudentAya ? "text-[#173f35]" : "text-ink-900"}`}>
                      Hi, {displayName}
                    </span>
                  </span>
                  <span
                    className={`inline-flex h-8 w-8 items-center justify-center rounded-full text-sm font-semibold ${
                      isStudentAya ? "bg-[#daf0e4] text-[#236447]" : "bg-brand-100 text-brand-700"
                    }`}
                  >
                    {avatarInitial}
                  </span>
                </span>
              </summary>

              <div
                className={`absolute right-0 mt-2 hidden w-56 rounded-xl p-3 group-open:block ${
                  isStudentAya
                    ? "border border-[#d4e6dc] bg-white shadow-[0_18px_34px_rgba(21,63,46,0.12)]"
                    : "border border-surface-200 bg-white shadow-soft"
                }`}
              >
                <p className={`text-xs uppercase tracking-[0.12em] ${isStudentAya ? "text-[#6d8478]" : "text-ink-500"}`}>
                  {currentRole}
                </p>
                <p className={`mt-1 truncate text-sm font-medium ${isStudentAya ? "text-[#173f35]" : "text-ink-900"}`}>
                  {userEmail}
                </p>
                <div className="mt-3 space-y-2">
                  <Link
                    href={profileHref}
                    className={`inline-flex w-full items-center justify-center rounded-xl px-3 py-2 text-sm font-medium transition ${
                      isStudentAya
                        ? "border border-[#d2e4da] bg-white text-[#2e4f45] hover:bg-[#f2f9f4]"
                        : "border border-surface-200 bg-white/80 text-ink-700 hover:bg-surface-100"
                    }`}
                  >
                    My profile
                  </Link>
                  {settingsHref && (
                    <Link
                      href={settingsHref}
                      className={`inline-flex w-full items-center justify-center rounded-xl px-3 py-2 text-sm font-medium transition ${
                        isStudentAya
                          ? "border border-[#d2e4da] bg-white text-[#2e4f45] hover:bg-[#f2f9f4]"
                          : "border border-surface-200 bg-white/80 text-ink-700 hover:bg-surface-100"
                      }`}
                    >
                      Settings
                    </Link>
                  )}
                  <div className="flex justify-center">
                    <LogoutButton />
                  </div>
                </div>
              </div>
            </details>
          </header>

          <div
            className={`mt-2 flex w-full items-center gap-2 overflow-x-auto px-3 py-2 sm:px-4 xl:hidden xl:px-5 ${
              isStudentAya
                ? "rounded-2xl border border-[#d7e8de] bg-[#f8fcf9]"
                : "rounded-xl border border-surface-200/80 bg-white/80"
            }`}
          >
            {primaryAction && (
              <Link
                href={primaryAction.href}
                className={`inline-flex shrink-0 items-center rounded-xl px-3 py-2 text-sm font-semibold text-white ${
                  isStudentAya
                    ? "bg-[#1f5c0c] shadow-[0_14px_26px_rgba(31,92,12,0.25)]"
                    : "bg-aya-gradient shadow-float"
                }`}
              >
                {primaryAction.label}
              </Link>
            )}
            {links.map((link) => (
              <Link
                key={link.href}
                href={link.href}
                className={`inline-flex shrink-0 items-center rounded-xl border px-3 py-2 text-sm font-medium transition ${
                  isStudentAya
                    ? "border-[#d2e4da] bg-white text-[#33534a] hover:bg-[#f2f9f4]"
                    : "border-surface-200 bg-white/85 text-ink-700 hover:bg-surface-100"
                }`}
              >
                {link.label}
              </Link>
            ))}
          </div>
        </div>
      </div>

      <div className={`mt-5 grid gap-4 ${isStudentAya ? "xl:grid-cols-[250px_minmax(0,1fr)]" : "xl:grid-cols-[240px_minmax(0,1fr)]"}`}>
        <aside
          className={`hidden p-4 xl:sticky xl:top-28 xl:block xl:self-start ${
            isStudentAya
              ? "rounded-[24px] border border-[#d5e5db] bg-[#f8fcf9] shadow-[0_18px_36px_rgba(28,71,53,0.1)]"
              : "rounded-2xl border border-white/70 bg-white/85 shadow-soft backdrop-blur"
          }`}
        >
          <p className={`text-xs uppercase tracking-[0.16em] ${isStudentAya ? "text-[#6d8478]" : "text-ink-500"}`}>{subtitle}</p>
          <h2 className={`mt-2 text-2xl font-semibold ${isStudentAya ? "text-[#173f35]" : "text-ink-900"}`}>Workspace</h2>
          <p className={`mt-2 text-sm ${isStudentAya ? "text-[#5f766b]" : "text-ink-500"}`}>{roleDescription}</p>
          <RoleSidebarNav links={links} title="Main menu" variant={isStudentAya ? "student_aya" : "default"} />
          {contextualQuickLinks.length > 0 && (
            <RoleSidebarNav
              links={contextualQuickLinks}
              title="Quick actions"
              variant={isStudentAya ? "student_aya" : "default"}
            />
          )}
        </aside>

        <main>{children}</main>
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
