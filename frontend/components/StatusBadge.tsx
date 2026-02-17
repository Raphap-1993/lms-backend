import type {
  CurriculumLessonRead,
  DashboardCourseCardRead,
  InstructorDashboardCourseRead
} from "@/lib/types";
import { cn } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";

type Status =
  | DashboardCourseCardRead["state"]
  | CurriculumLessonRead["lesson_state"]
  | InstructorDashboardCourseRead["progress_state"]
  | "published"
  | "draft";

const styles: Record<Status, string> = {
  not_started: "border-[#d2ddd7] bg-[#edf2ef] text-[#4a6459]",
  in_progress: "border-[#e5c7a6] bg-[#fbefe2] text-[#9d6132]",
  completed: "border-[#9bcab1] bg-[#e4f4ea] text-[#1f5c3e]",
  locked: "border-[#d2ddd7] bg-[#edf2ef] text-[#677d73]",
  unlocked: "border-[#9bcab1] bg-[#e4f4ea] text-[#1f5c3e]",
  published: "border-[#9bcab1] bg-[#e4f4ea] text-[#1f5c3e]",
  draft: "border-[#d2ddd7] bg-[#edf2ef] text-[#4a6459]",
  ready: "border-[#9bcab1] bg-[#e4f4ea] text-[#1f5c3e]",
  incomplete: "border-[#e5c7a6] bg-[#fbefe2] text-[#9d6132]",
  blocked: "border-[#e4b6aa] bg-[#fceeea] text-[#a64933]"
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
    <Badge variant="outline" className={cn("px-2.5 py-1 text-xs font-semibold", styles[status])}>
      {labels[status]}
    </Badge>
  );
}
