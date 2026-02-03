import { Card } from "@/components/Card";
import { CourseCard } from "@/components/CourseCard";
import { PageState } from "@/components/PageState";
import { PrimaryCTA } from "@/components/PrimaryCTA";
import { decideNavigation, getDashboard } from "@/lib/api";
import { AUTH_ROLES } from "@/lib/auth";
import { requireServerSession } from "@/lib/auth-server";
import { resolvePageErrorCopy } from "@/lib/error-copy";

const destinationLabels: Record<string, string> = {
  lesson_player: "Continue learning",
  course_curriculum: "Open curriculum",
  dashboard: "Stay on dashboard"
};

export default async function DashboardPage() {
  const session = requireServerSession({ allowedRoles: [AUTH_ROLES.STUDENT] });
  let dashboard: Awaited<ReturnType<typeof getDashboard>>;
  try {
    dashboard = await getDashboard(session.userId);
  } catch (error) {
    const copy = resolvePageErrorCopy(error, {
      title: "Dashboard unavailable",
      fallbackDescription: "We could not load your dashboard right now."
    });

    return (
      <PageState
        title={copy.title}
        description={copy.description}
        tone="error"
        action={{ href: "/courses", label: "Open courses" }}
      />
    );
  }

  const hasCourses = dashboard.courses.length > 0;

  let ctaHref: string | null = null;
  let ctaLabel = "Continue learning";
  let ctaNote: string | null = null;

  if (hasCourses) {
    const course = dashboard.courses[0];
    try {
      const decision = await decideNavigation({
        event: "course_opened",
        course_id: course.course_id,
        lesson_id: null
      });

      ctaLabel = destinationLabels[decision.destination] ?? "Continue learning";

      if (decision.destination === "lesson_player" && decision.lesson_id) {
        ctaHref = `/lessons/${decision.lesson_id}?enrollment_id=${course.enrollment_id}`;
      } else if (decision.destination === "course_curriculum") {
        ctaHref = `/courses/${course.course_id}?enrollment_id=${course.enrollment_id}`;
      } else if (decision.destination === "dashboard") {
        ctaHref = null;
        ctaNote = "You are already on the dashboard.";
      } else {
        ctaHref = null;
        ctaNote = "No available action.";
      }
    } catch {
      ctaHref = `/courses/${course.course_id}?enrollment_id=${course.enrollment_id}`;
      ctaLabel = "Open curriculum";
      ctaNote = "Navigation recommendations are unavailable right now.";
    }
  }

  if (!hasCourses) {
    ctaLabel = "No courses yet";
    ctaNote = "Enroll in a course to get started.";
  }

  return (
    <div className="space-y-8">
      <header className="flex flex-col gap-3">
        <h2 className="text-3xl font-semibold text-ink-900">Welcome back</h2>
        <div className="flex flex-wrap gap-6 text-sm text-ink-500">
          <span>Total courses: {dashboard.summary.total_courses}</span>
          <span>In progress: {dashboard.summary.in_progress_courses}</span>
          <span>Completed: {dashboard.summary.completed_courses}</span>
        </div>
        <div className="flex flex-col gap-2">
          <PrimaryCTA label={ctaLabel} href={ctaHref} disabled={!ctaHref} />
          {ctaNote && <p className="text-xs text-ink-500">{ctaNote}</p>}
        </div>
      </header>

      <div className="grid gap-6">
        {dashboard.courses.length === 0 && (
          <Card>
            <p className="text-sm text-ink-500">No courses available yet.</p>
          </Card>
        )}
        {dashboard.courses.map((course) => (
          <CourseCard key={course.enrollment_id} course={course} />
        ))}
      </div>
    </div>
  );
}
