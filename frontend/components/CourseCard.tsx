import type { DashboardCourseCardRead } from "@/lib/types";
import { Card } from "@/components/Card";
import { Progress } from "@/components/Progress";
import { StatusBadge } from "@/components/StatusBadge";

export function CourseCard({ course }: { course: DashboardCourseCardRead }) {
  return (
    <Card>
      <div className="flex items-start justify-between gap-4">
        <div>
          <p className="text-sm text-ink-500">Course</p>
          <h3 className="text-lg font-semibold text-ink-900">{course.title}</h3>
        </div>
        <StatusBadge status={course.state} />
      </div>
      <div className="mt-4">
        <Progress value={course.progress_percent} />
        <p className="mt-2 text-xs text-ink-500">{course.progress_percent}% completed</p>
        {course.state === "completed" && (
          <p className="mt-2 text-xs text-ink-500">Course completed</p>
        )}
      </div>
    </Card>
  );
}
