import Link from "next/link";

import { Card } from "@/components/Card";
import { PageState } from "@/components/PageState";
import { PrimaryCTA } from "@/components/PrimaryCTA";
import { StatusBadge } from "@/components/StatusBadge";
import { WorkspaceHeader } from "@/components/WorkspaceHeader";
import { getCourseCurriculum } from "@/lib/api";
import { resolvePageErrorCopy } from "@/lib/error-copy";

const lessonIcons: Record<string, string> = {
  video: "V",
  text: "T",
  quiz: "Q"
};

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
  const nextHref =
    nextLesson && !nextLesson.is_locked
      ? `/lessons/${nextLesson.lesson_id}?enrollment_id=${enrollmentId}`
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
    <div className="space-y-6">
      <WorkspaceHeader
        eyebrow="Curriculum"
        title={curriculum.course.title}
        description={`${curriculum.course.progress_percent}% completed`}
        actions={<PrimaryCTA label={ctaLabel} href={nextHref} disabled={!nextHref} />}
      />
      {ctaNote && <p className="-mt-3 text-xs text-ink-500">{ctaNote}</p>}

      <div className="space-y-4">
        {curriculum.sections.length === 0 && (
          <Card>
            <p className="text-sm text-ink-500">No lessons available yet.</p>
          </Card>
        )}
        {curriculum.sections.map((section) => (
          <Card key={section.id}>
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs text-ink-500">Section {section.order_index}</p>
                <h2 className="text-lg font-semibold text-ink-900">{section.title}</h2>
              </div>
            </div>
            <div className="mt-6 space-y-3">
              {section.lessons.map((lesson) => {
                const isLocked = lesson.lesson_state === "locked" || lesson.is_locked;
                const lessonHref = `/lessons/${lesson.id}?enrollment_id=${enrollmentId}`;
                const lessonRowContent = (
                  <>
                    <div className="flex items-center gap-3">
                      <span className="text-xs font-semibold text-ink-500">{lessonIcons[lesson.lesson_type]}</span>
                      <div>
                        <p className="text-sm font-medium text-ink-900">{lesson.title}</p>
                        <p className="text-xs text-ink-500">{lesson.lesson_type}</p>
                      </div>
                    </div>
                    <div className="flex items-center gap-3">
                      <StatusBadge status={lesson.lesson_state} />
                      {isLocked ? (
                        <span className="text-xs text-ink-500">Locked</span>
                      ) : (
                        <span className="text-xs font-medium text-brand-700">Open lesson</span>
                      )}
                    </div>
                  </>
                );

                return (
                  isLocked ? (
                    <div
                      key={lesson.id}
                      className="flex items-center justify-between rounded-xl border border-surface-200 px-4 py-3"
                    >
                      {lessonRowContent}
                    </div>
                  ) : (
                    <Link
                      key={lesson.id}
                      href={lessonHref}
                      className="flex items-center justify-between rounded-xl border border-surface-200 px-4 py-3 transition hover:bg-surface-50"
                    >
                      {lessonRowContent}
                    </Link>
                  )
                );
              })}
            </div>
          </Card>
        ))}
      </div>
    </div>
  );
}
