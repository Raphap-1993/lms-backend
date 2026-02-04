import Link from "next/link";

import { Card } from "@/components/Card";
import { MetricGrid } from "@/components/MetricGrid";
import { PageState } from "@/components/PageState";
import { StatusBadge } from "@/components/StatusBadge";
import { getInstructorDashboard } from "@/lib/api";
import { AUTH_ROLES } from "@/lib/auth";
import { requireServerSession } from "@/lib/auth-server";
import { resolvePageErrorCopy } from "@/lib/error-copy";

export default async function InstructorDashboardPage() {
  const session = requireServerSession({ allowedRoles: [AUTH_ROLES.INSTRUCTOR] });
  let dashboard: Awaited<ReturnType<typeof getInstructorDashboard>>;
  try {
    dashboard = await getInstructorDashboard(session.userId);
  } catch (error) {
    const copy = resolvePageErrorCopy(error, {
      title: "Instructor dashboard unavailable",
      fallbackDescription: "We could not load the instructor dashboard right now."
    });

    return (
      <PageState
        title={copy.title}
        description={copy.description}
        tone="error"
        action={{ href: "/instructor/courses", label: "Open courses" }}
      />
    );
  }

  const visibleCourses = dashboard.courses.slice(0, 6);

  return (
    <div className="space-y-4">
      <Card>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-xl font-semibold text-ink-900">Teaching overview</h2>
            <p className="text-sm text-ink-500">Monitor lesson readiness and blockers from a single panel.</p>
          </div>
          <Link href="/instructor/courses" className="text-sm font-medium text-ink-700 underline-offset-2 hover:underline">
            Open assigned courses
          </Link>
        </div>

        <div className="mt-3">
          <MetricGrid
            compact
            items={[
              { label: "Total courses", value: dashboard.summary.total_courses },
              { label: "Published", value: dashboard.summary.published_courses },
              { label: "Draft", value: dashboard.summary.draft_courses },
              { label: "Total lessons", value: dashboard.summary.total_lessons },
              { label: "Ready lessons", value: dashboard.summary.ready_lessons },
              { label: "Blocked lessons", value: dashboard.summary.blocked_lessons }
            ]}
          />
        </div>
      </Card>

      <Card>
        <div className="flex items-center justify-between">
          <h3 className="text-lg font-semibold text-ink-900">Assigned courses snapshot</h3>
          <span className="text-xs text-ink-500">
            Showing {visibleCourses.length} of {dashboard.courses.length}
          </span>
        </div>

        {dashboard.courses.length === 0 && (
          <PageState
            title="No courses assigned"
            description="Your instructor account has no assigned courses yet."
            action={{ href: "/instructor/courses", label: "Open courses" }}
          />
        )}

        {visibleCourses.length > 0 && (
          <ul className="mt-3 space-y-2">
            {visibleCourses.map((course) => (
              <li key={course.course_id} className="rounded-xl border border-surface-200 bg-surface-50 px-3 py-2.5">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-ink-900">{course.title}</p>
                    <p className="mt-0.5 text-xs text-ink-500">{course.primary_action.message}</p>
                  </div>
                  <StatusBadge status={course.progress_state} />
                </div>
                <div className="mt-2 grid gap-2 text-xs text-ink-500 sm:grid-cols-4">
                  <span>Lessons {course.stats.total_lessons}</span>
                  <span>Ready {course.stats.ready_lessons}</span>
                  <span>Blocked {course.stats.blocked_lessons}</span>
                  <span>Missing video {course.stats.missing_video_lessons}</span>
                </div>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  );
}
