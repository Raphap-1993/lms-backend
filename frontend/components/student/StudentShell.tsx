import Image from "next/image";
import Link from "next/link";
import type { ReactNode } from "react";
import { Search } from "lucide-react";

import { LogoutButton } from "@/components/LogoutButton";
import { StudentNavigation } from "@/components/student/StudentNavigation";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { getUserById } from "@/lib/api";
import { cn } from "@/lib/utils";

type StudentShellProps = {
  currentUserId: string;
  children: ReactNode;
};

export async function StudentShell({ currentUserId, children }: StudentShellProps) {
  let userEmail = "student@ayahealingretreats.com";

  try {
    const user = await getUserById(currentUserId);
    userEmail = user.email;
  } catch {
    // Keep a stable fallback when profile lookup fails.
  }

  const displayName = resolveDisplayName(userEmail);

  return (
    <div className="min-h-screen pb-6">
      <div className="mx-auto flex w-full max-w-[1460px] gap-4 px-3 pt-3 lg:px-6">
        <aside className="hidden w-[286px] shrink-0 xl:block">
          <div className="sticky top-4 space-y-4">
            <div className="rounded-[26px] bg-gradient-to-b from-[var(--aya-sidebar-from)] to-[var(--aya-sidebar-to)] p-5 text-white shadow-[0_22px_44px_rgba(19,74,52,0.28)]">
              <Image src="/brand/aya-logo-white.png" alt="AYA logo" width={116} height={36} priority />
              <Badge variant="outline" className="mt-4 border-white/30 bg-white/10 text-white">
                Student workspace
              </Badge>
            </div>

            <Card className="rounded-[24px] border-[#c9dfd2] bg-[var(--aya-surface)] p-4">
              <StudentNavigation />
            </Card>

            <Card className="rounded-[24px] border-[#c9dfd2] bg-white p-4">
              <div className="flex items-center gap-3">
                <Avatar className="h-11 w-11">
                  <AvatarFallback className="bg-[#d7eddf] text-[#1f5c3e]">{displayName.charAt(0).toUpperCase()}</AvatarFallback>
                </Avatar>
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold text-[#1e4137]">{displayName}</p>
                  <p className="truncate text-xs text-[#60796d]">{userEmail}</p>
                </div>
              </div>
              <div className="mt-4 grid gap-2">
                <Link
                  href="/dashboard/profile"
                  className={cn(buttonVariants({ variant: "aya-soft", size: "sm" }), "w-full")}
                >
                  My profile
                </Link>
                <LogoutButton className="w-full" />
              </div>
            </Card>
          </div>
        </aside>

        <div className="min-w-0 flex-1">
          <header className="sticky top-3 z-40 rounded-[24px] border border-[#c8ddd1] bg-white/95 p-3 shadow-[0_16px_34px_rgba(28,71,53,0.1)] backdrop-blur">
            <div className="flex flex-wrap items-center gap-2">
              <div className="flex min-w-0 items-center gap-2 lg:hidden">
                <div className="rounded-xl bg-gradient-to-br from-[#2d8a62] to-[#174d39] p-2">
                  <Image src="/brand/aya-logo-white.png" alt="AYA logo" width={66} height={20} />
                </div>
                <Badge variant="outline" className="border-[#bfd9cb] bg-[#eef7f1] text-[#3a5d51]">
                  Student
                </Badge>
              </div>

              <form action="/courses" method="get" className="order-3 w-full sm:order-none sm:flex-1">
                <label htmlFor="student-search" className="sr-only">
                  Search courses
                </label>
                <div className="relative">
                  <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#658075]" />
                  <Input
                    id="student-search"
                    name="q"
                    type="search"
                    placeholder="Search by course title"
                    className="h-10 border-[#c6ddd0] bg-[#f9fcfa] pl-9 text-[#173f35] placeholder:text-[#6b8478]"
                  />
                </div>
              </form>

              <div className="ml-auto flex items-center gap-2">
                <Link href="/courses" className={buttonVariants({ variant: "aya", size: "sm" })}>
                  Continue
                </Link>
                <Link href="/dashboard/profile" className={cn(buttonVariants({ variant: "aya-soft", size: "sm" }), "xl:hidden")}>
                  Profile
                </Link>
                <LogoutButton className="hidden sm:inline-flex xl:hidden" />
              </div>
            </div>
            <div className="mt-3 xl:hidden">
              <StudentNavigation mobile />
            </div>
          </header>

          <main className="mt-4 space-y-4">{children}</main>
        </div>
      </div>
    </div>
  );
}

function resolveDisplayName(email: string): string {
  const localPart = email.split("@")[0] ?? "Student";
  const normalized = localPart
    .replace(/[._-]+/g, " ")
    .trim()
    .split(" ")
    .filter(Boolean)
    .map((token) => token.charAt(0).toUpperCase() + token.slice(1))
    .join(" ");

  return normalized || "Student";
}
