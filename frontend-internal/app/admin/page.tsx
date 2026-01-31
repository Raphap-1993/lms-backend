import { Card } from "@/components/Card";
import { StatusBadge } from "@/components/StatusBadge";
import { getAdminDashboard } from "@/lib/api";

export default async function AdminDashboardPage() {
  const dashboard = await getAdminDashboard();

  return (
    <div className="space-y-8">
      <header className="space-y-2">
        <h1 className="text-3xl font-semibold text-ink-900">Admin dashboard</h1>
        <p className="text-sm text-ink-500">Internal overview.</p>
      </header>

      <Card>
        <div className="grid gap-4 text-sm text-ink-700 sm:grid-cols-2">
          <div>Total users: {dashboard.summary.total_users}</div>
          <div>Total courses: {dashboard.summary.total_courses}</div>
          <div>Published courses: {dashboard.summary.published_courses}</div>
          <div>Draft courses: {dashboard.summary.draft_courses}</div>
          <div>Total enrollments: {dashboard.summary.total_enrollments}</div>
          <div>Active enrollments: {dashboard.summary.active_enrollments}</div>
        </div>
      </Card>

      <div className="space-y-4">
        {dashboard.courses.length === 0 && (
          <Card>
            <p className="text-sm text-ink-500">No courses available.</p>
          </Card>
        )}
        {dashboard.courses.map((course) => (
          <Card key={course.course_id}>
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="text-sm text-ink-500">Course</p>
                <h2 className="text-lg font-semibold text-ink-900">{course.title}</h2>
              </div>
              <StatusBadge status={course.is_published ? "published" : "draft"} />
            </div>
            <div className="mt-4 grid gap-3 text-sm text-ink-700 sm:grid-cols-2">
              <div>Enrollments: {course.enrollments_count}</div>
              <div>Active enrollments: {course.active_enrollments_count}</div>
            </div>
          </Card>
        ))}
      </div>
    </div>
  );
}
