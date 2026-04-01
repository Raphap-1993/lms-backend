import Link from "next/link";
import { Lock } from "lucide-react";

import { Card } from "@/components/Card";
import { PageState } from "@/components/PageState";
import { PrimaryCTA } from "@/components/PrimaryCTA";
import { StatusBadge } from "@/components/StatusBadge";
import { WorkspaceHeader } from "@/components/WorkspaceHeader";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { getCourseCurriculum } from "@/lib/api";
import { resolvePageErrorCopy } from "@/lib/error-copy";
import { cn } from "@/lib/utils";

export default async function CourseCurriculumPage({
  params,
  searchParams
}: {
  params: { courseId: string };
  searchParams?: { enrollment_id?: string };
}) {
  const enrollmentId = searchParams?.enrollment_id;

  if (!enrollmentId) {
    return (
      <PageState
        title="Course curriculum"
        description="Open this page from your courses list to include an enrollment reference."
        action={{ href: "/courses", label: "Back to courses" }}
      />
    );
  }

  let curriculum: Awaited<ReturnType<typeof getCourseCurriculum>>;
  try {
    curriculum = await getCourseCurriculum(params.courseId, enrollmentId);
  } catch (error) {
    const copy = resolvePageErrorCopy(error, {
      title: "Curriculum unavailable",
      fallbackDescription: "We could not load this curriculum right now."
    });

    return (
      <PageState
        title={copy.title}
        description={copy.description}
        tone="error"
        action={{ href: "/courses", label: "Back to courses" }}
      />
    );
  }

  const nextLesson = curriculum.next_lesson;
  const lessonHrefSuffix = `enrollment_id=${encodeURIComponent(enrollmentId)}&course_id=${encodeURIComponent(params.courseId)}`;
  const nextHref =
    nextLesson && !nextLesson.is_locked
      ? `/lessons/${nextLesson.lesson_id}?${lessonHrefSuffix}`
      : null;
  const isCompleted = curriculum.course.state === "completed";
  const ctaLabel = isCompleted ? "Course completed" : "Continue learning";
  const ctaNote =
    !nextLesson
      ? "No unlocked lesson available."
      : nextLesson.is_locked
        ? "Next lesson is locked."
        : null;

  return (
    <div className="space-y-4 pb-4">
      <WorkspaceHeader
        eyebrow="Curriculum"
        title={curriculum.course.title}
        description={`${curriculum.course.progress_percent}% completed`}
        variant="student_aya"
        actions={<PrimaryCTA label={ctaLabel} href={nextHref} disabled={!nextHref} variant="aya-solid" />}
      />
      {ctaNote && <p className="-mt-2 text-xs text-[#60786c]">{ctaNote}</p>}

      <div className="grid gap-4 2xl:grid-cols-[minmax(0,1fr)_320px]">
        <div className="space-y-4">
          {curriculum.sections.length === 0 && (
            <Card className="rounded-[24px] border-[#c5ddd0] bg-white p-5">
              <p className="text-sm text-[#61796d]">No lessons available yet.</p>
            </Card>
          )}

          {curriculum.sections.map((section) => (
            <Card key={section.id} className="rounded-[24px] border-[#c5ddd0] bg-white p-0">
              <div className="flex items-center justify-between px-5 pt-5">
                <div>
                  <p className="text-xs uppercase tracking-[0.12em] text-[#6f8578]">Section {section.order_index}</p>
                  <h2 className="text-lg font-semibold text-[#173f35]">{section.title}</h2>
                </div>
                <Badge variant="outline" className="border-[#c4dbcf] bg-[#eef7f1] text-[#35564b]">
                  {section.lessons.length} lessons
                </Badge>
              </div>

              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Lesson</TableHead>
                    <TableHead>Type</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead className="text-right">Action</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {section.lessons.map((lesson) => {
                    const isLocked = lesson.lesson_state === "locked" || lesson.is_locked;
                    const lessonHref = `/lessons/${lesson.id}?${lessonHrefSuffix}`;
                    const actionLabel = isLocked ? "Locked" : "Open lesson";
                    return (
                      <TableRow key={lesson.id}>
                        <TableCell className="font-medium text-[#173f35]">{lesson.title}</TableCell>
                        <TableCell>
                          <Badge variant="outline" className="border-[#c8ddd1] bg-[#f4faf6] text-[#446257]">
                            {lesson.lesson_type}
                          </Badge>
                        </TableCell>
                        <TableCell>
                          <StatusBadge status={lesson.lesson_state} />
                        </TableCell>
                        <TableCell className="text-right">
                          {isLocked ? (
                            <span className="inline-flex items-center gap-1.5 text-xs text-[#6d8578]">
                              <Lock className="h-3.5 w-3.5" />
                              {actionLabel}
                            </span>
                          ) : (
                            <Link
                              href={lessonHref}
                              className={cn(buttonVariants({ variant: "aya-soft", size: "sm" }), "h-8 px-2.5")}
                            >
                              {actionLabel}
                            </Link>
                          )}
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </Card>
          ))}
        </div>

        <aside className="space-y-4 xl:sticky xl:top-28 xl:self-start">
          <Card className="rounded-[24px] border-[#c5ddd0] bg-white p-5">
            <p className="text-xs uppercase tracking-[0.14em] text-[#6f8578]">Course summary</p>
            <div className="mt-3 space-y-2">
              <div className="flex items-center justify-between rounded-xl border border-[#cae0d3] bg-[#f3f8f5] px-3 py-2">
                <span className="text-sm text-[#33544a]">Progress</span>
                <span className="text-sm font-semibold text-[#173f35]">{curriculum.course.progress_percent}%</span>
              </div>
              <div className="flex items-center justify-between rounded-xl border border-[#cae0d3] bg-[#f3f8f5] px-3 py-2">
                <span className="text-sm text-[#33544a]">State</span>
                <StatusBadge status={curriculum.course.state} />
              </div>
              <div className="flex items-center justify-between rounded-xl border border-[#cae0d3] bg-[#f3f8f5] px-3 py-2">
                <span className="text-sm text-[#33544a]">Sections</span>
                <span className="text-sm font-semibold text-[#173f35]">{curriculum.sections.length}</span>
              </div>
            </div>

            <div className="mt-4 space-y-2">
              <PrimaryCTA label={ctaLabel} href={nextHref} disabled={!nextHref} variant="aya-solid" />
              <Link href="/courses" className={cn(buttonVariants({ variant: "aya-soft", size: "sm" }), "w-full")}>
                Back to courses
              </Link>
            </div>
          </Card>
        </aside>
      </div>
    </div>
  );
}
