import Link from "next/link";

import { Card } from "@/components/Card";
import { PageState } from "@/components/PageState";
import { PrimaryCTA } from "@/components/PrimaryCTA";
import { Progress } from "@/components/Progress";
import { WorkspaceHeader } from "@/components/WorkspaceHeader";
import { getDashboard, getStudentEntry } from "@/lib/api";
import { AUTH_ROLES } from "@/lib/auth";
import { requireServerSession } from "@/lib/auth-server";
import { resolvePageErrorCopy } from "@/lib/error-copy";

function buildHref(
  destination: string,
  courseId: string,
  lessonId: string | null,
  enrollmentId: string
): string | null {
  if (destination === "lesson_player" && lessonId) {
    return `/lessons/${lessonId}?enrollment_id=${enrollmentId}`;
  }

  if (destination === "course_curriculum") {
    return `/courses/${courseId}?enrollment_id=${enrollmentId}`;
  }

  if (destination === "dashboard") {
    return "/dashboard";
  }

  return null;
}

const destinationLabels: Record<string, string> = {
  lesson_player: "Continue lesson",
  course_curriculum: "Open curriculum",
  dashboard: "Back to dashboard"
};

export default async function StudentCoursesPage({
  searchParams
}: {
  searchParams?: { course_id?: string; q?: string };
}) {
  const session = requireServerSession({ allowedRoles: [AUTH_ROLES.STUDENT] });
  let dashboard: Awaited<ReturnType<typeof getDashboard>>;
  try {
    dashboard = await getDashboard(session.userId);
  } catch (error) {
    const copy = resolvePageErrorCopy(error, {
      title: "Courses unavailable",
      fallbackDescription: "We could not load your courses right now."
    });

    return (
      <PageState
        title={copy.title}
        description={copy.description}
        tone="error"
        action={{ href: "/dashboard", label: "Back to dashboard" }}
      />
    );
  }

  if (dashboard.courses.length === 0) {
    return (
      <PageState
        title="Courses"
        description="You are not enrolled in any courses yet."
        action={{ href: "/dashboard", label: "Back to dashboard" }}
      />
    );
  }

  const query = searchParams?.q?.trim() ?? "";
  const normalizedQuery = query.toLowerCase();
  const visibleCourses = normalizedQuery
    ? dashboard.courses.filter((course) => course.title.toLowerCase().includes(normalizedQuery))
    : dashboard.courses;

  if (visibleCourses.length === 0) {
    return (
      <PageState
        title="No matching courses"
        description={`No courses match "${query}".`}
        action={{ href: "/courses", label: "Clear search" }}
      />
    );
  }

  const selected =
    visibleCourses.find((course) => course.course_id === searchParams?.course_id) ??
    visibleCourses[0];

  let entry: Awaited<ReturnType<typeof getStudentEntry>>;
  try {
    entry = await getStudentEntry(selected.course_id);
  } catch (error) {
    const copy = resolvePageErrorCopy(error, {
      title: "Course details unavailable",
      fallbackDescription: "We could not load this course right now."
    });

    return (
      <PageState
        title={copy.title}
        description={copy.description}
        tone="error"
        action={{ href: "/courses", label: "View courses" }}
      />
    );
  }
  const href = buildHref(entry.destination, selected.course_id, entry.lesson?.lesson_id ?? null, selected.enrollment_id);
  const isCompleted = entry.reason === "course_completed" || entry.progress_percent >= 100;
  const statusCopy = isCompleted
    ? "Course completed."
    : entry.reason === "locked"
      ? "Content is locked."
      : null;
  const ctaLabel = destinationLabels[entry.destination] ?? "Continue learning";
  const ctaNote = !href ? "No available action." : null;

  const headerDescription = normalizedQuery
    ? `${selected.title} - filtered by "${query}".`
    : selected.title;

  return (
    <div className="space-y-6">
      <WorkspaceHeader
        eyebrow="Student courses"
        title="Current course"
        description={headerDescription}
        actions={
          <Link href="/dashboard" className="text-sm font-medium text-ink-700 underline-offset-2 hover:underline">
            Back to dashboard
          </Link>
        }
      />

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
            <PrimaryCTA label={ctaLabel} href={href} disabled={!href} />
          </div>
          {ctaNote && <p className="text-xs text-ink-500">{ctaNote}</p>}
        </div>
      </Card>

      <div className="grid gap-3">
        {visibleCourses.map((course) => (
          <Card key={course.enrollment_id}>
            <div className="flex items-center justify-between gap-4">
              <div>
                <p className="text-sm font-medium text-ink-900">{course.title}</p>
                <p className="text-xs text-ink-500">{course.progress_percent}% completed</p>
              </div>
              <Link
                href={
                  normalizedQuery
                    ? `/courses?course_id=${course.course_id}&q=${encodeURIComponent(query)}`
                    : `/courses?course_id=${course.course_id}`
                }
                className="text-sm font-medium text-ink-900 underline-offset-2 hover:underline"
              >
                View
              </Link>
            </div>
          </Card>
        ))}
      </div>
    </div>
  );
}
