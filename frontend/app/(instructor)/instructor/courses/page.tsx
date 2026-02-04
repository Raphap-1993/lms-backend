import { Card } from "@/components/Card";
import { PageState } from "@/components/PageState";
import { StatusBadge } from "@/components/StatusBadge";
import { getInstructorDashboard } from "@/lib/api";
import { AUTH_ROLES } from "@/lib/auth";
import { requireServerSession } from "@/lib/auth-server";
import { resolvePageErrorCopy } from "@/lib/error-copy";

export default async function InstructorCoursesPage({
  searchParams
}: {
  searchParams?: { q?: string };
}) {
  const session = requireServerSession({ allowedRoles: [AUTH_ROLES.INSTRUCTOR] });
  let dashboard: Awaited<ReturnType<typeof getInstructorDashboard>>;
  try {
    dashboard = await getInstructorDashboard(session.userId);
  } catch (error) {
    const copy = resolvePageErrorCopy(error, {
      title: "Instructor courses unavailable",
      fallbackDescription: "We could not load assigned courses right now."
    });

    return (
      <PageState
        title={copy.title}
        description={copy.description}
        tone="error"
        action={{ href: "/instructor/dashboard", label: "Back to dashboard" }}
      />
    );
  }

  const query = searchParams?.q?.trim() ?? "";
  const normalizedQuery = query.toLowerCase();
  const visibleCourses = normalizedQuery
    ? dashboard.courses.filter((course) => course.title.toLowerCase().includes(normalizedQuery))
    : dashboard.courses;

  return (
    <div className="space-y-8">
      <header className="space-y-2">
        <h2 className="text-3xl font-semibold text-ink-900">Instructor courses</h2>
        <p className="text-sm text-ink-500">
          Read-only overview of assigned courses.
          {normalizedQuery && (
            <span className="ml-2 text-xs uppercase tracking-[0.12em] text-ink-500">filtered by "{query}"</span>
          )}
        </p>
      </header>

      <div className="space-y-4">
        {visibleCourses.length === 0 && (
          <PageState
            title={normalizedQuery ? "No matching courses" : "No courses assigned"}
            description={
              normalizedQuery
                ? `No assigned courses match "${query}".`
                : "Your instructor account has no assigned courses yet."
            }
            action={{
              href: normalizedQuery ? "/instructor/courses" : "/instructor/dashboard",
              label: normalizedQuery ? "Clear search" : "Back to dashboard"
            }}
          />
        )}

        {visibleCourses.map((course) => (
          <Card key={course.course_id}>
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="text-sm text-ink-500">Course</p>
                <h3 className="text-lg font-semibold text-ink-900">{course.title}</h3>
              </div>
              <StatusBadge status={course.progress_state} />
            </div>

            <div className="mt-4 grid gap-3 text-sm text-ink-700 sm:grid-cols-2">
              <div>Total lessons: {course.stats.total_lessons}</div>
              <div>Ready lessons: {course.stats.ready_lessons}</div>
              <div>Blocked lessons: {course.stats.blocked_lessons}</div>
              <div>Missing videos: {course.stats.missing_video_lessons}</div>
            </div>

            <p className="mt-4 text-sm text-ink-500">{course.primary_action.message}</p>
          </Card>
        ))}
      </div>
    </div>
  );
}
