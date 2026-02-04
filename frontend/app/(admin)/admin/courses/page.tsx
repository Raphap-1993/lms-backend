import { Card } from "@/components/Card";
import { PageState } from "@/components/PageState";
import { StatusBadge } from "@/components/StatusBadge";
import { listCourses } from "@/lib/api";
import { resolvePageErrorCopy } from "@/lib/error-copy";

export default async function AdminCoursesPage({
  searchParams
}: {
  searchParams?: { q?: string };
}) {
  let courses: Awaited<ReturnType<typeof listCourses>>;
  try {
    courses = await listCourses();
  } catch (error) {
    const copy = resolvePageErrorCopy(error, {
      title: "Courses unavailable",
      fallbackDescription: "We could not load the course catalog right now."
    });

    return (
      <PageState
        title={copy.title}
        description={copy.description}
        tone="error"
        action={{ href: "/admin/dashboard", label: "Back to dashboard" }}
      />
    );
  }

  const query = searchParams?.q?.trim() ?? "";
  const normalizedQuery = query.toLowerCase();
  const visibleCourses = normalizedQuery
    ? courses.filter((course) => course.title.toLowerCase().includes(normalizedQuery))
    : courses;

  return (
    <div className="space-y-8">
      <header className="space-y-2">
        <h2 className="text-3xl font-semibold text-ink-900">Courses</h2>
        <p className="text-sm text-ink-500">
          Read-only catalog for administrators.
          {normalizedQuery && (
            <span className="ml-2 text-xs uppercase tracking-[0.12em] text-ink-500">filtered by "{query}"</span>
          )}
        </p>
      </header>

      <div className="space-y-4">
        {visibleCourses.length === 0 && (
          <PageState
            title={normalizedQuery ? "No matching courses" : "No courses available"}
            description={
              normalizedQuery
                ? `No catalog courses match "${query}".`
                : "There are no courses available to display yet."
            }
            action={{
              href: normalizedQuery ? "/admin/courses" : "/admin/dashboard",
              label: normalizedQuery ? "Clear search" : "Back to dashboard"
            }}
          />
        )}

        {visibleCourses.map((course) => (
          <Card key={course.id}>
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="text-sm text-ink-500">Course</p>
                <h3 className="text-lg font-semibold text-ink-900">{course.title}</h3>
                {course.description && <p className="mt-1 text-sm text-ink-500">{course.description}</p>}
              </div>
              <StatusBadge status={course.is_published ? "published" : "draft"} />
            </div>

            <div className="mt-4 grid gap-2 text-xs text-ink-500 sm:grid-cols-2">
              <p>Created: {new Date(course.created_at).toLocaleDateString()}</p>
              <p>Updated: {new Date(course.updated_at).toLocaleDateString()}</p>
            </div>
          </Card>
        ))}
      </div>
    </div>
  );
}
