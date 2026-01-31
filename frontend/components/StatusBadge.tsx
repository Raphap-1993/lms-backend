import type { DashboardCourseCardRead, CurriculumLessonRead } from "@/lib/types";

type Status = DashboardCourseCardRead["state"] | CurriculumLessonRead["lesson_state"];

const styles: Record<Status, string> = {
  not_started: "bg-surface-100 text-ink-700",
  in_progress: "bg-amber-100 text-amber-900",
  completed: "bg-emerald-100 text-emerald-900",
  locked: "bg-surface-100 text-ink-500",
  unlocked: "bg-emerald-50 text-emerald-900"
};

const labels: Record<Status, string> = {
  not_started: "Not started",
  in_progress: "In progress",
  completed: "Completed",
  locked: "Locked",
  unlocked: "Unlocked"
};

export function StatusBadge({ status }: { status: Status }) {
  return (
    <span className={`inline-flex items-center rounded-full px-3 py-1 text-xs font-semibold ${styles[status]}`}>
      {labels[status]}
    </span>
  );
}
