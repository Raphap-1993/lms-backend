import type {
  CurriculumLessonRead,
  DashboardCourseCardRead,
  InstructorDashboardCourseRead
} from "@/lib/types";

type Status =
  | DashboardCourseCardRead["state"]
  | CurriculumLessonRead["lesson_state"]
  | InstructorDashboardCourseRead["progress_state"]
  | "published"
  | "draft";

const styles: Record<Status, string> = {
  not_started: "bg-surface-100 text-ink-700 border border-surface-200",
  in_progress: "bg-earth-100 text-earth-500 border border-earth-300",
  completed: "bg-brand-100 text-brand-700 border border-brand-300",
  locked: "bg-surface-100 text-ink-500 border border-surface-200",
  unlocked: "bg-brand-50 text-brand-700 border border-brand-300",
  published: "bg-brand-100 text-brand-700 border border-brand-300",
  draft: "bg-surface-100 text-ink-700 border border-surface-200",
  ready: "bg-brand-100 text-brand-700 border border-brand-300",
  incomplete: "bg-earth-100 text-earth-500 border border-earth-300",
  blocked: "bg-earth-100 text-earth-500 border border-earth-300"
};

const labels: Record<Status, string> = {
  not_started: "Not started",
  in_progress: "In progress",
  completed: "Completed",
  locked: "Locked",
  unlocked: "Unlocked",
  published: "Published",
  draft: "Draft",
  ready: "Ready",
  incomplete: "Incomplete",
  blocked: "Blocked"
};

export function StatusBadge({ status }: { status: Status }) {
  return (
    <span className={`inline-flex items-center rounded-full px-3 py-1 text-xs font-semibold ${styles[status]}`}>
      {labels[status]}
    </span>
  );
}
