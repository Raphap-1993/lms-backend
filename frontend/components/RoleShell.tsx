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
  const spotlightProgress = Math.min(92, Math.max(32, links.length * 22));
  const spotlightMetrics = [
    { label: "Guided tracks", value: `${links.length}` },
    { label: "Live circles", value: "4 weekly" },
    { label: "Icaros library", value: "Growing" }
  ];

  return (
    <div className="mx-auto w-full max-w-[1560px] px-4 py-6 sm:px-6 lg:px-8">
      <div className="grid gap-4 lg:grid-cols-[78px_260px_minmax(0,1fr)] xl:grid-cols-[78px_260px_minmax(0,1fr)_300px]">
        <aside className="hidden min-h-[760px] rounded-[30px] bg-aya-gradient p-4 shadow-float lg:flex lg:flex-col lg:items-center lg:justify-between">
          <div className="space-y-3">
            {["home", "spark", "circle", "settings"].map((item) => (
              <button
                key={item}
                type="button"
                className="flex h-10 w-10 items-center justify-center rounded-2xl bg-white/20 text-white transition hover:bg-white/35"
                aria-label={item}
              >
                <span className="text-xs font-semibold uppercase tracking-[0.12em]">{item.slice(0, 1)}</span>
              </button>
            ))}
          </div>
          <div className="h-10 w-10 rounded-2xl border border-white/40 bg-white/20" />
        </aside>

        <aside className="hidden min-h-[760px] rounded-[30px] border border-white/70 bg-white/85 p-5 shadow-soft backdrop-blur lg:flex lg:flex-col">
          <div className="rounded-2xl bg-mist-gradient p-4">
            <p className="text-xs uppercase tracking-[0.16em] text-ink-500">Aya Healing Retreats</p>
            <h2 className="mt-2 text-xl font-semibold text-ink-900">Icaros Cloud</h2>
            <p className="mt-1 text-xs text-ink-500">Conscious learning workspace</p>
          </div>

          {links[0] && (
            <Link
              href={links[0].href}
              className="mt-5 inline-flex items-center justify-center rounded-xl bg-aya-gradient px-4 py-2 text-sm font-semibold text-white shadow-float transition hover:brightness-105"
            >
              Continue path
            </Link>
          )}

          <nav className="mt-6 space-y-2">
            <p className="text-xs uppercase tracking-[0.14em] text-ink-500">Workspace</p>
            {links.map((link) => (
              <Link
                key={link.href}
                href={link.href}
                className="flex items-center rounded-xl border border-transparent px-3 py-2 text-sm font-medium text-ink-700 transition hover:border-surface-200 hover:bg-surface-100"
              >
                {link.label}
              </Link>
            ))}
          </nav>

          <div className="mt-6 space-y-2 rounded-2xl border border-surface-200 bg-surface-50 p-4">
            <p className="text-xs uppercase tracking-[0.14em] text-ink-500">Practice ritual</p>
            <p className="text-sm text-ink-700">Review one icaro, practice in silence, and log your reflection.</p>
          </div>

          <div className="mt-auto">
            <LogoutButton />
          </div>
        </aside>

        <section className="min-h-[760px] rounded-[30px] border border-white/70 bg-white/80 p-5 shadow-soft backdrop-blur sm:p-6">
          <header className="flex flex-col gap-4 xl:flex-row xl:items-end xl:justify-between">
            <div>
              <p className="text-xs uppercase tracking-[0.16em] text-ink-500">{subtitle}</p>
              <h1 className="mt-2 text-3xl font-semibold text-ink-900">{title}</h1>
              <p className="mt-2 text-sm text-ink-500">
                Spiritual education flow for Aya Healing Retreats and the Icaros curriculum.
              </p>
            </div>

            <div className="flex w-full flex-col gap-3 xl:w-auto xl:items-end">
              <label className="flex w-full items-center gap-2 rounded-xl border border-surface-200 bg-white px-3 py-2 shadow-sm xl:min-w-[320px]">
                <span className="text-xs uppercase tracking-[0.12em] text-ink-500">Search</span>
                <input
                  type="text"
                  placeholder="Search lessons, modules, reflections..."
                  className="w-full bg-transparent text-sm text-ink-900 outline-none placeholder:text-ink-500"
                />
              </label>

              <div className="flex flex-wrap gap-2 lg:hidden">
                {links.map((link) => (
                  <Link
                    key={link.href}
                    href={link.href}
                    className="inline-flex items-center rounded-xl border border-surface-200 bg-white/80 px-3 py-2 text-sm font-medium text-ink-700"
                  >
                    {link.label}
                  </Link>
                ))}
                <LogoutButton />
              </div>
            </div>
          </header>

          <main className="mt-8">{children}</main>
        </section>

        <aside className="hidden min-h-[760px] rounded-[30px] border border-white/70 bg-white/88 p-5 shadow-soft backdrop-blur xl:flex xl:flex-col">
          <div>
            <p className="text-xs uppercase tracking-[0.16em] text-ink-500">Guidance panel</p>
            <h2 className="mt-2 text-xl font-semibold text-ink-900">Learning pulse</h2>
          </div>

          <div className="mt-6 rounded-2xl border border-surface-200 bg-mist-gradient p-4">
            <div
              className="mx-auto flex h-36 w-36 items-center justify-center rounded-full"
              style={{
                background: `conic-gradient(#42b986 ${spotlightProgress}%, #d7e8df ${spotlightProgress}% 100%)`
              }}
            >
              <div className="flex h-24 w-24 flex-col items-center justify-center rounded-full bg-white/95">
                <span className="text-2xl font-semibold text-ink-900">{spotlightProgress}%</span>
                <span className="text-[11px] uppercase tracking-[0.12em] text-ink-500">Flow</span>
              </div>
            </div>
            <p className="mt-4 text-center text-sm text-ink-700">Cadence aligned with your current role.</p>
          </div>

          <ul className="mt-6 space-y-3">
            {spotlightMetrics.map((metric) => (
              <li key={metric.label} className="flex items-center justify-between rounded-xl border border-surface-200 bg-white/75 px-3 py-2">
                <span className="text-sm text-ink-700">{metric.label}</span>
                <span className="text-sm font-semibold text-ink-900">{metric.value}</span>
              </li>
            ))}
          </ul>

          <div className="mt-auto rounded-2xl bg-aya-gradient p-4 text-white">
            <p className="text-sm font-semibold">Icaro of the day</p>
            <p className="mt-2 text-sm text-white/90">
              "Sing with intention, study with patience, and integrate with presence."
            </p>
          </div>
        </aside>
      </div>
    </div>
  );
}
