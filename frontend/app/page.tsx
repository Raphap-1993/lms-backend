import { Card } from "@/components/Card";
import { PrimaryCTA } from "@/components/PrimaryCTA";
import { Progress } from "@/components/Progress";
import { getStudentEntry } from "@/lib/api";

function buildHref(
  destination: string,
  courseId: string,
  lessonId: string | null,
  enrollmentId?: string,
  userId?: string
): string | null {
  if (destination === "lesson_player" && lessonId && enrollmentId) {
    return `/lessons/${lessonId}?enrollment_id=${enrollmentId}`;
  }
  if (destination === "course_curriculum" && enrollmentId) {
    return `/courses/${courseId}?enrollment_id=${enrollmentId}`;
  }
  if (destination === "dashboard" && userId) {
    return `/dashboard?user_id=${userId}`;
  }
  return null;
}

const destinationLabels: Record<string, string> = {
  lesson_player: "Continue lesson",
  course_curriculum: "Open curriculum",
  dashboard: "Back to dashboard"
};

export default async function StudentEntryPage({
  searchParams
}: {
  searchParams: { course_id?: string; enrollment_id?: string; user_id?: string };
}) {
  const courseId = searchParams.course_id;
  const enrollmentId = searchParams.enrollment_id;
  const userId = searchParams.user_id;

  if (!courseId) {
    return (
      <Card>
        <h1 className="text-2xl font-semibold text-ink-900">Student entry</h1>
        <p className="mt-2 text-sm text-ink-500">Provide a course_id query parameter.</p>
      </Card>
    );
  }

  const entry = await getStudentEntry(courseId);
  const href = buildHref(entry.destination, courseId, entry.lesson?.lesson_id ?? null, enrollmentId, userId);
  const isCompleted = entry.reason === "course_completed" || entry.progress_percent >= 100;
  const statusCopy = isCompleted
    ? "Course completed."
    : entry.reason === "locked"
      ? "Content is locked."
      : null;
  const ctaLabel = destinationLabels[entry.destination] ?? "Continue learning";
  const ctaNote = !href ? "No available action." : null;

  return (
    <div className="space-y-8">
      <header>
        <h1 className="text-3xl font-semibold text-ink-900">Current course</h1>
        <p className="mt-2 text-sm text-ink-500">{courseId}</p>
      </header>

      <Card>
        <div className="flex flex-col gap-6">
          <div>
            <p className="text-sm font-medium text-ink-700">Overall progress</p>
            <div className="mt-3">
              <Progress value={entry.progress_percent} />
              <p className="mt-2 text-xs text-ink-500">{entry.progress_percent}% completed</p>
            </div>
          </div>

          <div className="flex flex-col gap-1">
            <p className="text-sm text-ink-500">Next step</p>
            <p className="text-base font-medium text-ink-900">{entry.destination}</p>
            <p className="text-xs text-ink-500">{entry.reason}</p>
            {statusCopy && <p className="text-xs text-ink-500">{statusCopy}</p>}
          </div>

          <div className="flex items-center justify-between rounded-xl bg-surface-100 px-4 py-3">
            <div>
              <p className="text-xs text-ink-500">Next lesson</p>
              <p className="text-sm font-medium text-ink-900">
                {entry.lesson ? entry.lesson.title : "No unlocked lesson"}
              </p>
            </div>
            <PrimaryCTA
              label={ctaLabel}
              href={href}
              disabled={!href}
            />
          </div>
          {ctaNote && <p className="text-xs text-ink-500">{ctaNote}</p>}
        </div>
      </Card>
    </div>
  );
}
