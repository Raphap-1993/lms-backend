import { Card } from "@/components/Card";
import { StatusBadge } from "@/components/StatusBadge";
import { listCourses } from "@/lib/api";

export default async function AdminCoursesPage() {
  const courses = await listCourses();

  return (
    <div className="space-y-8">
      <header className="space-y-2">
        <h2 className="text-3xl font-semibold text-ink-900">Courses</h2>
        <p className="text-sm text-ink-500">Read-only catalog for administrators.</p>
      </header>

      <div className="space-y-4">
        {courses.length === 0 && (
          <Card>
            <p className="text-sm text-ink-500">No courses available.</p>
          </Card>
        )}

        {courses.map((course) => (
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
