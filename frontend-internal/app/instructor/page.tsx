import { Card } from "@/components/Card";
import { StatusBadge } from "@/components/StatusBadge";
import { getInstructorDashboard } from "@/lib/api";

export default async function InstructorDashboardPage({
  searchParams
}: {
  searchParams: { instructor_id?: string };
}) {
  const instructorId = searchParams.instructor_id;

  if (!instructorId) {
    return (
      <Card>
        <h1 className="text-2xl font-semibold text-ink-900">Instructor dashboard</h1>
        <p className="mt-2 text-sm text-ink-500">Provide an instructor_id query parameter.</p>
      </Card>
    );
  }

  const dashboard = await getInstructorDashboard(instructorId);

  return (
    <div className="space-y-8">
      <header className="space-y-2">
        <h1 className="text-3xl font-semibold text-ink-900">Instructor dashboard</h1>
        <p className="text-sm text-ink-500">Internal overview.</p>
      </header>

      <Card>
        <div className="grid gap-4 text-sm text-ink-700 sm:grid-cols-2">
          <div>Total courses: {dashboard.summary.total_courses}</div>
          <div>Published courses: {dashboard.summary.published_courses}</div>
          <div>Draft courses: {dashboard.summary.draft_courses}</div>
          <div>Total lessons: {dashboard.summary.total_lessons}</div>
          <div>Ready lessons: {dashboard.summary.ready_lessons}</div>
          <div>Blocked lessons: {dashboard.summary.blocked_lessons}</div>
        </div>
      </Card>

      <div className="space-y-4">
        {dashboard.courses.length === 0 && (
          <Card>
            <p className="text-sm text-ink-500">No courses assigned.</p>
          </Card>
        )}
        {dashboard.courses.map((course) => (
          <Card key={course.course_id}>
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="text-sm text-ink-500">Course</p>
                <h2 className="text-lg font-semibold text-ink-900">{course.title}</h2>
              </div>
              <StatusBadge status={course.progress_state} />
            </div>
            <div className="mt-4 grid gap-3 text-sm text-ink-700 sm:grid-cols-2">
              <div>Total lessons: {course.stats.total_lessons}</div>
              <div>Ready lessons: {course.stats.ready_lessons}</div>
              <div>Blocked lessons: {course.stats.blocked_lessons}</div>
              <div>Missing videos: {course.stats.missing_video_lessons}</div>
            </div>
            <div className="mt-4 text-sm text-ink-500">
              {course.primary_action.message}
            </div>
          </Card>
        ))}
      </div>
    </div>
  );
}
