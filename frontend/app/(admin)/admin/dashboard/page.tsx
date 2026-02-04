import Link from "next/link";

import { Card } from "@/components/Card";
import { MetricGrid } from "@/components/MetricGrid";
import { PageState } from "@/components/PageState";
import { StatusBadge } from "@/components/StatusBadge";
import { getAdminDashboard } from "@/lib/api";
import { resolvePageErrorCopy } from "@/lib/error-copy";

export default async function AdminDashboardPage() {
  let dashboard: Awaited<ReturnType<typeof getAdminDashboard>>;
  try {
    dashboard = await getAdminDashboard();
  } catch (error) {
    const copy = resolvePageErrorCopy(error, {
      title: "Admin dashboard unavailable",
      fallbackDescription: "We could not load the admin dashboard right now."
    });

    return (
      <PageState
        title={copy.title}
        description={copy.description}
        tone="error"
        action={{ href: "/admin/courses", label: "Open courses" }}
      />
    );
  }

  const visibleCourses = dashboard.courses.slice(0, 6);

  return (
    <div className="space-y-4">
      <Card>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-xl font-semibold text-ink-900">Platform overview</h2>
            <p className="text-sm text-ink-500">Governance snapshot for users, catalog status, and enrollments.</p>
          </div>
          <Link href="/admin/courses" className="text-sm font-medium text-ink-700 underline-offset-2 hover:underline">
            Open catalog operations
          </Link>
        </div>

        <div className="mt-3">
          <MetricGrid
            compact
            items={[
              { label: "Total users", value: dashboard.summary.total_users },
              { label: "Total courses", value: dashboard.summary.total_courses },
              { label: "Published", value: dashboard.summary.published_courses },
              { label: "Draft", value: dashboard.summary.draft_courses },
              { label: "Enrollments", value: dashboard.summary.total_enrollments },
              { label: "Active enrollments", value: dashboard.summary.active_enrollments }
            ]}
          />
        </div>
      </Card>

      <Card>
        <div className="flex items-center justify-between">
          <h3 className="text-lg font-semibold text-ink-900">Catalog snapshot</h3>
          <span className="text-xs text-ink-500">
            Showing {visibleCourses.length} of {dashboard.courses.length}
          </span>
        </div>

        {dashboard.courses.length === 0 && (
          <PageState
            title="No courses available"
            description="No courses are available for reporting yet."
            action={{ href: "/admin/courses", label: "Open courses" }}
          />
        )}

        {visibleCourses.length > 0 && (
          <ul className="mt-3 space-y-2">
            {visibleCourses.map((course) => (
              <li key={course.course_id} className="rounded-xl border border-surface-200 bg-surface-50 px-3 py-2.5">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-ink-900">{course.title}</p>
                    <p className="mt-0.5 text-xs text-ink-500">Enrollments {course.enrollments_count}</p>
                  </div>
                  <StatusBadge status={course.is_published ? "published" : "draft"} />
                </div>
                <div className="mt-2 flex items-center justify-between text-xs text-ink-500">
                  <span>Active enrollments {course.active_enrollments_count}</span>
                  <Link
                    href="/admin/courses"
                    className="font-medium text-brand-700 underline-offset-2 hover:underline"
                  >
                    Manage
                  </Link>
                </div>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  );
}
