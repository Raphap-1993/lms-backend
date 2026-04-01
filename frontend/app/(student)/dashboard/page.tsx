import Link from "next/link";
import { Sparkles } from "lucide-react";

import { Card } from "@/components/Card";
import { PageState } from "@/components/PageState";
import { Progress } from "@/components/Progress";
import { StatusBadge } from "@/components/StatusBadge";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { decideNavigation, getDashboard } from "@/lib/api";
import { AUTH_ROLES } from "@/lib/auth";
import { requireServerSession } from "@/lib/auth-server";
import { resolvePageErrorCopy } from "@/lib/error-copy";
import type { DashboardCourseCardRead } from "@/lib/types";
import { cn } from "@/lib/utils";

const destinationLabels: Record<string, string> = {
  lesson_player: "Continue learning",
  course_curriculum: "Open curriculum",
  dashboard: "Stay on dashboard"
};

function formatActivityDate(value: string | null): string {
  if (!value) {
    return "No recent activity";
  }

  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    return "No recent activity";
  }

  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "2-digit",
    year: "numeric"
  }).format(date);
}

function courseHref(course: DashboardCourseCardRead): string {
  return `/courses/${course.course_id}?enrollment_id=${course.enrollment_id}`;
}

export default async function DashboardPage() {
  const session = requireServerSession({ allowedRoles: [AUTH_ROLES.STUDENT] });
  let dashboard: Awaited<ReturnType<typeof getDashboard>>;
  try {
    dashboard = await getDashboard(session.userId);
  } catch (error) {
    const copy = resolvePageErrorCopy(error, {
      title: "Dashboard unavailable",
      fallbackDescription: "We could not load your dashboard right now."
    });

    return (
      <PageState
        title={copy.title}
        description={copy.description}
        tone="error"
        action={{ href: "/courses", label: "Open courses" }}
      />
    );
  }

  const hasCourses = dashboard.courses.length > 0;
  const recentCourses = [...dashboard.courses]
    .sort((a, b) => {
      const left = a.last_activity_at ? new Date(a.last_activity_at).getTime() : 0;
      const right = b.last_activity_at ? new Date(b.last_activity_at).getTime() : 0;
      return right - left;
    })
    .slice(0, 4);

  const visibleCourses = dashboard.courses.slice(0, 6);
  const activeCourse = dashboard.courses[0] ?? null;

  let ctaHref: string | null = null;
  let ctaLabel = "Continue learning";
  let ctaNote: string | null = null;

  if (activeCourse) {
    try {
      const decision = await decideNavigation({
        event: "course_opened",
        course_id: activeCourse.course_id,
        lesson_id: null
      });

      ctaLabel = destinationLabels[decision.destination] ?? "Continue learning";

      if (decision.destination === "lesson_player" && decision.lesson_id) {
        const query = `enrollment_id=${encodeURIComponent(activeCourse.enrollment_id)}&course_id=${encodeURIComponent(activeCourse.course_id)}`;
        ctaHref = `/lessons/${decision.lesson_id}?${query}`;
      } else if (decision.destination === "course_curriculum") {
        ctaHref = courseHref(activeCourse);
      } else if (decision.destination === "dashboard") {
        ctaNote = "You are already in your best next-action view.";
      } else {
        ctaNote = "No available action.";
      }
    } catch {
      ctaHref = courseHref(activeCourse);
      ctaLabel = "Open curriculum";
      ctaNote = "Navigation recommendations are unavailable right now.";
    }
  } else {
    ctaLabel = "No courses yet";
    ctaNote = "Enroll in a course to get started.";
  }

  return (
    <div className="space-y-4 pb-4">
      <section className="grid gap-4 2xl:grid-cols-[minmax(0,1.2fr)_minmax(320px,0.8fr)]">
        <Card className="overflow-hidden rounded-[26px] border-none bg-gradient-to-br from-[#2a8d63] via-[#206a4d] to-[#174d39] p-0 text-white shadow-[0_22px_44px_rgba(18,74,52,0.25)]">
          <div className="space-y-4 p-5">
            <Badge variant="outline" className="border-white/30 bg-white/10 text-white">
              Student command center
            </Badge>
            <div className="space-y-1">
              <h2 className="text-2xl font-semibold">Welcome back</h2>
              <p className="text-sm text-white/85">
                End-to-end learning flow: check progress, jump to your next lesson, and close open loops in one pass.
              </p>
            </div>
            <div className="grid gap-2 sm:grid-cols-3">
              <div className="rounded-xl border border-white/20 bg-white/10 px-3 py-2">
                <p className="text-[11px] uppercase tracking-[0.12em] text-white/75">Courses</p>
                <p className="mt-1 text-xl font-semibold">{dashboard.summary.total_courses}</p>
              </div>
              <div className="rounded-xl border border-[#f0c69f]/65 bg-[#e7a66f]/25 px-3 py-2">
                <p className="text-[11px] uppercase tracking-[0.12em] text-white/75">In progress</p>
                <p className="mt-1 text-xl font-semibold">{dashboard.summary.in_progress_courses}</p>
              </div>
              <div className="rounded-xl border border-white/20 bg-white/10 px-3 py-2">
                <p className="text-[11px] uppercase tracking-[0.12em] text-white/75">Completed</p>
                <p className="mt-1 text-xl font-semibold">{dashboard.summary.completed_courses}</p>
              </div>
            </div>
          </div>
        </Card>

        <Card className="rounded-[24px] border-[#c5ddd0] bg-white p-5">
          <div className="space-y-4">
            <div>
              <p className="text-xs uppercase tracking-[0.12em] text-[#6c8478]">Next action</p>
              <h3 className="mt-1 text-xl font-semibold text-[#173f35]">{ctaLabel}</h3>
            </div>

            {activeCourse ? (
              <div className="space-y-3 rounded-xl border border-[#cae0d3] bg-[#f2f8f4] p-3">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-[#173f35]">{activeCourse.title}</p>
                    <p className="text-xs text-[#62796d]">Current course context</p>
                  </div>
                  <StatusBadge status={activeCourse.state} />
                </div>
                <div>
                  <Progress value={activeCourse.progress_percent} />
                  <p className="mt-1 text-xs text-[#62796d]">{activeCourse.progress_percent}% completed</p>
                </div>
                <div className="rounded-lg border border-[#ebc8a7] bg-[#fdf3e8] px-2.5 py-1.5">
                  <p className="text-[11px] uppercase tracking-[0.1em] text-[#915a30]">Momentum signal</p>
                  <p className="text-xs text-[#9d673d]">Keep a steady lesson cadence this week.</p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <Link
                    href={ctaHref ?? courseHref(activeCourse)}
                    className={buttonVariants({ variant: "aya", size: "sm" })}
                  >
                    {ctaLabel}
                  </Link>
                </div>
              </div>
            ) : (
              <p className="rounded-xl border border-[#cae0d3] bg-[#f2f8f4] px-3 py-2 text-sm text-[#60786c]">
                No active course yet.
              </p>
            )}

            {ctaNote && (
              <p className="flex items-center gap-2 text-xs text-[#60786c]">
                <Sparkles className="h-3.5 w-3.5" />
                {ctaNote}
              </p>
            )}
          </div>
        </Card>
      </section>

      <section className="grid gap-4 2xl:grid-cols-[minmax(0,1fr)_330px]">
        <Card className="rounded-[24px] border-[#c5ddd0] bg-white p-0">
          <div className="flex items-center justify-between px-5 pt-5">
            <div>
              <p className="text-xs uppercase tracking-[0.12em] text-[#6c8478]">Course table</p>
              <h3 className="text-lg font-semibold text-[#173f35]">My courses</h3>
            </div>
            <Link href="/courses" className={buttonVariants({ variant: "aya-soft", size: "sm" })}>
              View all
            </Link>
          </div>

          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Course</TableHead>
                <TableHead>Progress</TableHead>
                <TableHead>State</TableHead>
                <TableHead>Last activity</TableHead>
                <TableHead className="text-right">Action</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {!hasCourses && (
                <TableRow>
                  <TableCell colSpan={5} className="text-sm text-[#60786c]">
                    No courses available yet.
                  </TableCell>
                </TableRow>
              )}
              {visibleCourses.map((course) => (
                <TableRow key={course.enrollment_id}>
                  <TableCell className="font-medium text-[#173f35]">{course.title}</TableCell>
                  <TableCell>
                    <div className="w-32 space-y-1">
                      <Progress value={course.progress_percent} />
                      <p className="text-xs text-[#60786c]">{course.progress_percent}%</p>
                    </div>
                  </TableCell>
                  <TableCell>
                    <StatusBadge status={course.state} />
                  </TableCell>
                  <TableCell className="text-xs text-[#60786c]">{formatActivityDate(course.last_activity_at)}</TableCell>
                  <TableCell className="text-right">
                    <Link
                      href={courseHref(course)}
                      className={cn(buttonVariants({ variant: "aya-soft", size: "sm" }), "h-8 px-2.5")}
                    >
                      {course.primary_action.label}
                    </Link>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </Card>

        <Card className="rounded-[24px] border-[#c5ddd0] bg-white p-5">
          <div className="flex items-center justify-between">
            <h3 className="text-lg font-semibold text-[#173f35]">Recent activity</h3>
            <Badge variant="outline" className="aya-warm-soft text-[10px] uppercase tracking-[0.08em]">
              Live feed
            </Badge>
          </div>
          <div className="mt-3 space-y-2">
            {recentCourses.length === 0 && (
              <div className="rounded-xl border border-[#cae0d3] bg-[#f2f8f4] px-3 py-2 text-sm text-[#60786c]">
                No recent activity available.
              </div>
            )}
            {recentCourses.map((course) => (
              <Link
                key={course.enrollment_id}
                href={courseHref(course)}
                className="block rounded-xl border border-[#cae0d3] bg-[#f2f8f4] px-3 py-2 transition hover:bg-[#eaf4ee]"
              >
                <p className="truncate text-sm font-semibold text-[#173f35]">{course.title}</p>
                <div className="mt-1 flex items-center justify-between text-xs text-[#60786c]">
                  <span>{formatActivityDate(course.last_activity_at)}</span>
                  <span>{course.progress_percent}%</span>
                </div>
              </Link>
            ))}
          </div>
        </Card>
      </section>
    </div>
  );
}
