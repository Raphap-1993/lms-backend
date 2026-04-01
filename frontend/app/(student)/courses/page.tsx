import Link from "next/link";
import { Filter, MoveRight } from "lucide-react";

import { Card } from "@/components/Card";
import { PageState } from "@/components/PageState";
import { Progress } from "@/components/Progress";
import { StatusBadge } from "@/components/StatusBadge";
import { WorkspaceHeader } from "@/components/WorkspaceHeader";
import { buttonVariants } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { getDashboard, getStudentEntry } from "@/lib/api";
import { AUTH_ROLES } from "@/lib/auth";
import { requireServerSession } from "@/lib/auth-server";
import { resolvePageErrorCopy } from "@/lib/error-copy";
import { cn } from "@/lib/utils";

function buildHref(
  destination: string,
  courseId: string,
  lessonId: string | null,
  enrollmentId: string
): string | null {
  if (destination === "lesson_player" && lessonId) {
    const query = `enrollment_id=${encodeURIComponent(enrollmentId)}&course_id=${encodeURIComponent(courseId)}`;
    return `/lessons/${lessonId}?${query}`;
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

function formatActivityDate(value: string | null): string {
  if (!value) {
    return "No activity yet";
  }

  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    return "No activity yet";
  }

  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "2-digit",
    year: "numeric"
  }).format(date);
}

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
  const selectedCourseHref = `/courses/${selected.course_id}?enrollment_id=${selected.enrollment_id}`;
  const progressPercent = Math.max(0, Math.min(100, selected.progress_percent));
  const isCompleted = selected.state === "completed" || progressPercent >= 100;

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

  let href = buildHref(entry.destination, selected.course_id, entry.lesson?.lesson_id ?? null, selected.enrollment_id);
  const statusCopy = isCompleted
    ? "Course completed."
    : entry.reason === "locked"
      ? "Content is locked."
      : null;
  let ctaLabel = destinationLabels[entry.destination] ?? "Continue learning";
  const ctaNote = !href ? "No available action." : null;
  let decisionReason = entry.reason;

  if (isCompleted) {
    href = selectedCourseHref;
    ctaLabel = "Review curriculum";
    decisionReason = "course_completed";
  }

  const headerDescription = normalizedQuery
    ? `${selected.title} - filtered by "${query}".`
    : selected.title;

  return (
    <div className="space-y-4 pb-4">
      <WorkspaceHeader
        eyebrow="Student courses"
        title="My learning board"
        description={headerDescription}
        variant="student_aya"
        actions={
          <Link href="/dashboard" className={buttonVariants({ variant: "aya-soft", size: "sm" })}>
            Back to dashboard
          </Link>
        }
      />

      <section className="grid gap-4 2xl:grid-cols-[minmax(0,1.2fr)_minmax(320px,0.8fr)]">
        <Card className="rounded-[24px] border-[#c5ddd0] bg-white p-5">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-xs uppercase tracking-[0.12em] text-[#6c8478]">Selected course</p>
              <h3 className="mt-1 text-2xl font-semibold text-[#173f35]">{selected.title}</h3>
            </div>
            <StatusBadge status={selected.state} />
          </div>

          <div className="mt-5 space-y-4">
            <div>
              <p className="text-sm font-medium text-[#34574c]">Overall progress</p>
              <div className="mt-2">
                <Progress value={progressPercent} />
                <p className="mt-1 text-xs text-[#61796d]">{progressPercent}% completed</p>
              </div>
            </div>

            <div className="rounded-xl border border-[#cbe0d4] bg-[#f3f8f5] px-4 py-3">
              <p className="text-xs uppercase tracking-[0.12em] text-[#6b8277]">Decision engine</p>
              <p className="mt-1 text-sm font-semibold text-[#173f35]">{ctaLabel}</p>
              <p className="text-xs text-[#5f776b]">Reason: {decisionReason}</p>
              {statusCopy && <p className="text-xs text-[#5f776b]">{statusCopy}</p>}
            </div>
            <div className="rounded-xl border border-[#ebc8a7] bg-[#fdf3e8] px-4 py-2.5">
              <p className="text-xs uppercase tracking-[0.12em] text-[#915a30]">Study tip</p>
              <p className="text-xs text-[#9d673d]">A short 20-30 min session keeps progress more stable than long gaps.</p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <Link
                href={href ?? selectedCourseHref}
                className={cn(buttonVariants({ variant: "aya", size: "sm" }), "gap-1.5")}
              >
                {ctaLabel}
                <MoveRight className="h-4 w-4" />
              </Link>
              <Link href={selectedCourseHref} className={buttonVariants({ variant: "aya-soft", size: "sm" })}>
                Open curriculum
              </Link>
            </div>
            {ctaNote && <p className="text-xs text-[#61796d]">{ctaNote}</p>}
          </div>
        </Card>

        <Card className="rounded-[24px] border-[#c5ddd0] bg-white p-5">
          <p className="text-xs uppercase tracking-[0.12em] text-[#6c8478]">Student snapshot</p>
          <div className="mt-3 space-y-2">
            <div className="flex items-center justify-between rounded-xl border border-[#cbe0d4] bg-[#f3f8f5] px-3 py-2">
              <span className="text-sm text-[#33544a]">Total courses</span>
              <span className="text-sm font-semibold text-[#173f35]">{dashboard.summary.total_courses}</span>
            </div>
            <div className="flex items-center justify-between rounded-xl border border-[#cbe0d4] bg-[#f3f8f5] px-3 py-2">
              <span className="text-sm text-[#33544a]">In progress</span>
              <span className="rounded-full border border-[#ebc8a7] bg-[#fdf3e8] px-2 py-0.5 text-sm font-semibold text-[#915a30]">
                {dashboard.summary.in_progress_courses}
              </span>
            </div>
            <div className="flex items-center justify-between rounded-xl border border-[#cbe0d4] bg-[#f3f8f5] px-3 py-2">
              <span className="text-sm text-[#33544a]">Completed</span>
              <span className="text-sm font-semibold text-[#173f35]">{dashboard.summary.completed_courses}</span>
            </div>
          </div>
          {normalizedQuery && (
            <p className="mt-3 flex items-center gap-1.5 text-xs text-[#60786c]">
              <Filter className="h-3.5 w-3.5" />
              Filter: "{query}"
            </p>
          )}
        </Card>
      </section>

      <Card className="rounded-[24px] border-[#c5ddd0] bg-white p-0">
        <div className="px-5 pt-5">
          <p className="text-xs uppercase tracking-[0.12em] text-[#6c8478]">Enrollment table</p>
          <h3 className="text-lg font-semibold text-[#173f35]">All active enrollments</h3>
        </div>

        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Course</TableHead>
              <TableHead>Progress</TableHead>
              <TableHead>Status</TableHead>
              <TableHead>Last activity</TableHead>
              <TableHead className="text-right">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {visibleCourses.map((course) => (
              <TableRow key={course.enrollment_id}>
                <TableCell className="font-medium text-[#173f35]">{course.title}</TableCell>
                <TableCell>
                  <div className="w-32 space-y-1">
                    <Progress value={course.progress_percent} />
                    <p className="text-xs text-[#60786c]">{course.progress_percent}%</p>
                  </div>
                </TableCell>
                <TableCell>
                  <StatusBadge status={course.state} />
                </TableCell>
                <TableCell className="text-xs text-[#60786c]">{formatActivityDate(course.last_activity_at)}</TableCell>
                <TableCell className="text-right">
                  <div className="inline-flex gap-2">
                    <Link
                      href={
                        normalizedQuery
                          ? `/courses?course_id=${course.course_id}&q=${encodeURIComponent(query)}`
                          : `/courses?course_id=${course.course_id}`
                      }
                      className={cn(buttonVariants({ variant: "aya-soft", size: "sm" }), "h-8 px-2.5")}
                    >
                      Select
                    </Link>
                    <Link
                      href={`/courses/${course.course_id}?enrollment_id=${course.enrollment_id}`}
                      className={cn(buttonVariants({ variant: "outline", size: "sm" }), "h-8 border-[#c4ddd0] text-[#294d42]")}
                    >
                      Curriculum
                    </Link>
                  </div>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </Card>
    </div>
  );
}
