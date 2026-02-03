import Link from "next/link";

import { Card } from "@/components/Card";
import { PageState } from "@/components/PageState";
import { PrimaryCTA } from "@/components/PrimaryCTA";
import { Progress } from "@/components/Progress";
import { StatusBadge } from "@/components/StatusBadge";
import { decideNavigation, getDashboard } from "@/lib/api";
import { AUTH_ROLES } from "@/lib/auth";
import { requireServerSession } from "@/lib/auth-server";
import { resolvePageErrorCopy } from "@/lib/error-copy";

const destinationLabels: Record<string, string> = {
  lesson_player: "Continue learning",
  course_curriculum: "Open curriculum",
  dashboard: "Stay on dashboard"
};

const quickAccessCardStyles = [
  "bg-aya-gradient text-white",
  "bg-white text-ink-900 border border-surface-200",
  "bg-white text-ink-900 border border-surface-200"
];

function formatActivityDate(value: string | null): string {
  if (!value) {
    return "No recent activity";
  }

  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    return "No recent activity";
  }

  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "2-digit",
    year: "numeric"
  }).format(date);
}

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
  const quickAccessCourses = dashboard.courses.slice(0, 3);
  const folderCourses = dashboard.courses.slice(0, 4);
  const recentCourses = [...dashboard.courses]
    .sort((a, b) => {
      const left = a.last_activity_at ? new Date(a.last_activity_at).getTime() : 0;
      const right = b.last_activity_at ? new Date(b.last_activity_at).getTime() : 0;
      return right - left;
    })
    .slice(0, 6);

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
      <header className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_320px]">
        <Card>
          <h2 className="text-3xl font-semibold text-ink-900">Student dashboard</h2>
          <p className="mt-2 text-sm text-ink-500">
            Keep your Icaros practice steady with one clear next step per session.
          </p>
          <div className="mt-4 flex flex-wrap gap-2">
            <span className="rounded-full bg-surface-100 px-3 py-1 text-xs font-medium text-ink-700">
              Courses: {dashboard.summary.total_courses}
            </span>
            <span className="rounded-full bg-surface-100 px-3 py-1 text-xs font-medium text-ink-700">
              In progress: {dashboard.summary.in_progress_courses}
            </span>
            <span className="rounded-full bg-surface-100 px-3 py-1 text-xs font-medium text-ink-700">
              Completed: {dashboard.summary.completed_courses}
            </span>
          </div>
        </Card>

        <Card>
          <p className="text-xs uppercase tracking-[0.14em] text-ink-500">Quick action</p>
          <div className="mt-3">
            <PrimaryCTA label={ctaLabel} href={ctaHref} disabled={!ctaHref} />
          </div>
          {ctaNote && <p className="mt-3 text-xs text-ink-500">{ctaNote}</p>}
        </Card>
      </header>

      <section className="grid gap-4 sm:grid-cols-3">
        <Card>
          <p className="text-xs uppercase tracking-[0.14em] text-ink-500">Total paths</p>
          <p className="mt-2 text-3xl font-semibold text-ink-900">{dashboard.summary.total_courses}</p>
        </Card>
        <Card>
          <p className="text-xs uppercase tracking-[0.14em] text-ink-500">Active now</p>
          <p className="mt-2 text-3xl font-semibold text-ink-900">{dashboard.summary.in_progress_courses}</p>
        </Card>
        <Card>
          <p className="text-xs uppercase tracking-[0.14em] text-ink-500">Integrated</p>
          <p className="mt-2 text-3xl font-semibold text-ink-900">{dashboard.summary.completed_courses}</p>
        </Card>
      </section>

      <section className="space-y-4">
        <div className="flex items-center justify-between">
          <h3 className="text-xl font-semibold text-ink-900">Quick access</h3>
          <Link href="/courses" className="text-sm font-medium text-ink-700 underline-offset-2 hover:underline">
            Open all courses
          </Link>
        </div>

        <div className="grid gap-4 lg:grid-cols-3">
          {quickAccessCourses.length === 0 && (
            <Card>
              <p className="text-sm text-ink-500">No courses available yet.</p>
            </Card>
          )}

          {quickAccessCourses.map((course, index) => (
            <article
              key={course.enrollment_id}
              className={`rounded-2xl p-5 shadow-soft ${quickAccessCardStyles[index] ?? quickAccessCardStyles[1]}`}
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className={`text-xs uppercase tracking-[0.14em] ${index === 0 ? "text-white/70" : "text-ink-500"}`}>
                    Icaro
                  </p>
                  <h4 className={`mt-2 text-lg font-semibold ${index === 0 ? "text-white" : "text-ink-900"}`}>
                    {course.title}
                  </h4>
                </div>
                <StatusBadge status={course.state} />
              </div>

              <div className="mt-4">
                <Progress value={course.progress_percent} />
                <div className={`mt-2 flex items-center justify-between text-xs ${index === 0 ? "text-white/80" : "text-ink-500"}`}>
                  <span>{course.progress_percent}% completed</span>
                  <span>{course.primary_action.label}</span>
                </div>
              </div>
            </article>
          ))}
        </div>
      </section>

      <section className="space-y-4">
        <h3 className="text-xl font-semibold text-ink-900">Icaros folders</h3>
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {folderCourses.length === 0 && (
            <Card>
              <p className="text-sm text-ink-500">No folders available.</p>
            </Card>
          )}

          {folderCourses.map((course) => (
            <Card key={course.enrollment_id}>
              <p className="text-xs uppercase tracking-[0.14em] text-ink-500">Course folder</p>
              <h4 className="mt-2 text-lg font-semibold text-ink-900">{course.title}</h4>
              <p className="mt-2 text-sm text-ink-500">Progress {course.progress_percent}%</p>
              <Link
                href={`/courses/${course.course_id}?enrollment_id=${course.enrollment_id}`}
                className="mt-4 inline-flex text-sm font-medium text-ink-700 underline-offset-2 hover:underline"
              >
                Open curriculum
              </Link>
            </Card>
          ))}
        </div>
      </section>

      <section className="rounded-2xl border border-white/70 bg-white/85 p-4 shadow-soft sm:p-6">
        <div className="flex items-center justify-between">
          <h3 className="text-xl font-semibold text-ink-900">Recent study activity</h3>
          <Link href="/courses" className="text-sm font-medium text-ink-700 underline-offset-2 hover:underline">
            View all
          </Link>
        </div>

        <div className="mt-4 overflow-x-auto">
          <table className="min-w-full text-left text-sm text-ink-700">
            <thead>
              <tr className="text-xs uppercase tracking-[0.12em] text-ink-500">
                <th className="px-3 py-2">Icaro</th>
                <th className="px-3 py-2">Progress</th>
                <th className="px-3 py-2">Last activity</th>
                <th className="px-3 py-2">Status</th>
              </tr>
            </thead>
            <tbody>
              {recentCourses.length === 0 && (
                <tr>
                  <td colSpan={4} className="px-3 py-4 text-ink-500">
                    No recent activity available.
                  </td>
                </tr>
              )}
              {recentCourses.map((course) => (
                <tr key={course.enrollment_id} className="border-t border-surface-200">
                  <td className="px-3 py-3 font-medium text-ink-900">{course.title}</td>
                  <td className="px-3 py-3">{course.progress_percent}%</td>
                  <td className="px-3 py-3">{formatActivityDate(course.last_activity_at)}</td>
                  <td className="px-3 py-3">
                    <StatusBadge status={course.state} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
