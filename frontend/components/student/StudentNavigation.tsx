"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { BookOpenCheck, LayoutDashboard, UserRound } from "lucide-react";

import { cn } from "@/lib/utils";

type StudentNavigationProps = {
  mobile?: boolean;
};

type NavItem = {
  href: string;
  label: string;
  description: string;
  icon: typeof LayoutDashboard;
};

const navigation: NavItem[] = [
  {
    href: "/dashboard",
    label: "Overview",
    description: "Progress and next action",
    icon: LayoutDashboard
  },
  {
    href: "/courses",
    label: "My learning",
    description: "Courses, curriculum and lessons",
    icon: BookOpenCheck
  },
  {
    href: "/dashboard/profile",
    label: "Profile",
    description: "Credentials and account",
    icon: UserRound
  }
];

function isActive(pathname: string, href: string): boolean {
  if (href === "/dashboard") {
    return pathname === "/dashboard";
  }

  if (href === "/courses") {
    return pathname === "/courses" || pathname.startsWith("/courses/") || pathname.startsWith("/lessons/");
  }

  return pathname === href || pathname.startsWith(`${href}/`);
}

export function StudentNavigation({ mobile = false }: StudentNavigationProps) {
  const pathname = usePathname();

  if (mobile) {
    return (
      <nav className="flex gap-2 overflow-x-auto pb-1">
        {navigation.map((item) => {
          const active = isActive(pathname, item.href);
          const Icon = item.icon;
          return (
            <Link
              key={item.href}
              href={item.href}
              aria-current={active ? "page" : undefined}
              className={cn(
                "inline-flex shrink-0 items-center gap-2 rounded-xl border px-3 py-2 text-xs font-medium transition",
                active
                  ? "border-[#8ec5aa] bg-[#e3f3e9] text-[#1f5c3e]"
                  : "border-[#cbe0d4] bg-white text-[#38594f] hover:bg-[#f2f8f4]"
              )}
            >
              <Icon className="h-3.5 w-3.5" />
              {item.label}
            </Link>
          );
        })}
      </nav>
    );
  }

  return (
    <nav className="space-y-2">
      {navigation.map((item) => {
        const active = isActive(pathname, item.href);
        const Icon = item.icon;
        return (
          <Link
            key={item.href}
            href={item.href}
            aria-current={active ? "page" : undefined}
            className={cn(
              "flex items-start gap-3 rounded-xl border px-3 py-3 transition",
              active
                ? "border-[#89c2a6] bg-[#e1f2e8] text-[#1f5c3e]"
                : "border-transparent bg-white text-[#35554a] hover:border-[#c9dfd1] hover:bg-[#f2f8f4]"
            )}
          >
            <span
              className={cn(
                "mt-0.5 inline-flex h-7 w-7 items-center justify-center rounded-lg",
                active ? "bg-[#c8e8d7]" : "bg-[#ecf5ef]"
              )}
            >
              <Icon className="h-4 w-4" />
            </span>
            <span className="min-w-0">
              <span className="block text-sm font-semibold">{item.label}</span>
              <span className="block text-xs text-[#638075]">{item.description}</span>
            </span>
          </Link>
        );
      })}
    </nav>
  );
}
