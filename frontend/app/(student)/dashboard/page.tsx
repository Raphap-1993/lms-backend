import Link from "next/link";

import { Card } from "@/components/Card";
import { MetricGrid } from "@/components/MetricGrid";
import { PageState } from "@/components/PageState";
import { PrimaryCTA } from "@/components/PrimaryCTA";
import { StatusBadge } from "@/components/StatusBadge";
import { decideNavigation, getDashboard } from "@/lib/api";
import { AUTH_ROLES } from "@/lib/auth";
import { requireServerSession } from "@/lib/auth-server";
import { resolvePageErrorCopy } from "@/lib/error-copy";
import type { DashboardCourseCardRead } from "@/lib/types";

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

  const visibleCourses = dashboard.courses.slice(0, 4);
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
        ctaHref = `/lessons/${decision.lesson_id}?enrollment_id=${activeCourse.enrollment_id}`;
      } else if (decision.destination === "course_curriculum") {
        ctaHref = courseHref(activeCourse);
      } else if (decision.destination === "dashboard") {
        ctaNote = "You are already on the dashboard.";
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
    <div className="space-y-4">
      <section className="grid gap-4 xl:grid-cols-[minmax(0,1.25fr)_minmax(300px,0.75fr)]">
        <Card>
          <p className="text-xs uppercase tracking-[0.16em] text-ink-500">Student overview</p>
          <h2 className="mt-2 text-2xl font-semibold text-ink-900">Welcome back</h2>
          <p className="mt-1 text-sm text-ink-500">Track progress and return quickly to your active icaro.</p>
          <div className="mt-3">
            <MetricGrid
              compact
              items={[
                { label: "Courses", value: dashboard.summary.total_courses },
                { label: "In progress", value: dashboard.summary.in_progress_courses },
                { label: "Completed", value: dashboard.summary.completed_courses }
              ]}
            />
          </div>
        </Card>

        <Card>
          <p className="text-xs uppercase tracking-[0.14em] text-ink-500">Next step</p>
          <div className="mt-3">
            <PrimaryCTA label={ctaLabel} href={ctaHref} disabled={!ctaHref} />
          </div>
          {activeCourse && (
            <div className="mt-3 rounded-xl border border-surface-200 bg-surface-50 p-3">
              <p className="text-xs uppercase tracking-[0.12em] text-ink-500">Current icaro</p>
              <p className="mt-1 text-sm font-semibold text-ink-900">{activeCourse.title}</p>
              <div className="mt-2 flex items-center justify-between">
                <span className="text-xs text-ink-500">{activeCourse.progress_percent}% completed</span>
                <StatusBadge status={activeCourse.state} />
              </div>
            </div>
          )}
          {ctaNote && <p className="mt-2 text-xs text-ink-500">{ctaNote}</p>}
        </Card>
      </section>

      <section className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_340px]">
        <Card>
          <div className="flex items-center justify-between">
            <h3 className="text-lg font-semibold text-ink-900">My courses</h3>
            <Link href="/courses" className="text-xs font-medium text-ink-700 underline-offset-2 hover:underline">
              View all
            </Link>
          </div>

          <ul className="mt-3 space-y-2">
            {!hasCourses && (
              <li className="rounded-xl border border-surface-200 bg-surface-50 px-3 py-2 text-sm text-ink-500">
                No courses available yet.
              </li>
            )}
            {visibleCourses.map((course) => (
              <li key={course.enrollment_id} className="rounded-xl border border-surface-200 bg-surface-50 px-3 py-2">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-ink-900">{course.title}</p>
                    <p className="mt-0.5 text-xs text-ink-500">{course.progress_percent}% completed</p>
                  </div>
                  <StatusBadge status={course.state} />
                </div>
                <div className="mt-2 flex items-center justify-between">
                  <span className="text-xs text-ink-500">{formatActivityDate(course.last_activity_at)}</span>
                  <Link
                    href={courseHref(course)}
                    className="text-xs font-medium text-brand-700 underline-offset-2 hover:underline"
                  >
                    {course.primary_action.label}
                  </Link>
                </div>
              </li>
            ))}
          </ul>
        </Card>

        <Card>
          <div className="flex items-center justify-between">
            <h3 className="text-lg font-semibold text-ink-900">Recent activity</h3>
            <Link href="/courses" className="text-xs font-medium text-ink-700 underline-offset-2 hover:underline">
              Courses
            </Link>
          </div>

          <ul className="mt-3 space-y-2">
            {recentCourses.length === 0 && (
              <li className="rounded-xl border border-surface-200 bg-surface-50 px-3 py-2 text-sm text-ink-500">
                No recent activity available.
              </li>
            )}
            {recentCourses.map((course) => (
              <li key={course.enrollment_id} className="rounded-xl border border-surface-200 bg-surface-50 px-3 py-2">
                <p className="truncate text-sm font-medium text-ink-900">{course.title}</p>
                <div className="mt-1 flex items-center justify-between">
                  <span className="text-xs text-ink-500">{formatActivityDate(course.last_activity_at)}</span>
                  <span className="text-xs text-ink-500">{course.progress_percent}%</span>
                </div>
              </li>
            ))}
          </ul>
        </Card>
      </section>
    </div>
  );
}
