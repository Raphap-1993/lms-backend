import type { DashboardCourseCardRead } from "@/lib/types";

import { Card } from "@/components/Card";
import { Progress } from "@/components/Progress";
import { StatusBadge } from "@/components/StatusBadge";

export function CourseCard({ course }: { course: DashboardCourseCardRead }) {
  return (
    <Card>
      <div className="flex items-start justify-between gap-4">
        <div>
          <p className="text-xs uppercase tracking-[0.14em] text-ink-500">Icaro</p>
          <h3 className="text-lg font-semibold text-ink-900">{course.title}</h3>
        </div>
        <StatusBadge status={course.state} />
      </div>
      <div className="mt-5">
        <Progress value={course.progress_percent} />
        <div className="mt-2 flex items-center justify-between text-xs text-ink-500">
          <span>{course.progress_percent}% completed</span>
          <span>{course.primary_action.label}</span>
        </div>
        {course.state === "completed" && (
          <p className="mt-2 text-xs text-ink-500">Course completed</p>
        )}
      </div>
    </Card>
  );
}
