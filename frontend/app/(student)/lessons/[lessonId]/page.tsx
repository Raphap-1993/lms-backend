import Link from "next/link";

import { Card } from "@/components/Card";
import { PageState } from "@/components/PageState";
import { PrimaryCTA } from "@/components/PrimaryCTA";
import { WorkspaceHeader } from "@/components/WorkspaceHeader";
import { getLessonPlayer } from "@/lib/api";
import { resolvePageErrorCopy } from "@/lib/error-copy";

const ctaRoutes: Record<string, (lessonId: string, courseId: string, enrollmentId: string, nextLessonId: string | null) => string | null> = {
  go_to_next: (_lessonId, _courseId, enrollmentId, nextLessonId) =>
    nextLessonId ? `/lessons/${nextLessonId}?enrollment_id=${enrollmentId}` : null,
  go_back_to_course: (_lessonId, courseId, enrollmentId) =>
    `/courses/${courseId}?enrollment_id=${enrollmentId}`,
  retry: (lessonId, _courseId, enrollmentId) =>
    `/lessons/${lessonId}?enrollment_id=${enrollmentId}`
};

export default async function LessonPlayerPage({
  params,
  searchParams
}: {
  params: { lessonId: string };
  searchParams?: { enrollment_id?: string };
}) {
  const enrollmentId = searchParams?.enrollment_id;

  if (!enrollmentId) {
    return (
      <PageState
        title="Lesson player"
        description="Open this lesson from a course to include an enrollment reference."
        action={{ href: "/courses", label: "Back to courses" }}
      />
    );
  }

  let data: Awaited<ReturnType<typeof getLessonPlayer>>;
  try {
    data = await getLessonPlayer(params.lessonId, enrollmentId);
  } catch (error) {
    const copy = resolvePageErrorCopy(error, {
      title: "Lesson unavailable",
      fallbackDescription: "We could not load this lesson right now."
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
  const screen = data.ui_state.screen;
  const primary = data.ui_state.primary_cta;
  const primaryHref =
    primary?.action
      ? ctaRoutes[primary.action]?.(
          params.lessonId,
          data.course_id,
          enrollmentId,
          data.next_hint && !data.next_hint.is_locked ? data.next_hint.lesson_id : null
        ) ?? null
      : null;
  const lockedMessage = data.gating.message ?? "This lesson is locked.";

  const courseHref = `/courses/${data.course_id}?enrollment_id=${enrollmentId}`;

  return (
    <div className="space-y-6">
      <WorkspaceHeader
        eyebrow="Lesson player"
        title={data.title}
        description={data.lesson_type}
        actions={
          <Link href={courseHref} className="text-sm font-medium text-ink-700 underline-offset-2 hover:underline">
            Back to course
          </Link>
        }
      />

      {screen === "video_player" && (
        <Card>
          {data.video ? (
            <video
              className="w-full rounded-xl"
              controls
              poster={data.video.poster_url}
              src={data.video.playback.hls_url}
            />
          ) : (
            <p className="text-sm text-ink-500">Video unavailable.</p>
          )}
        </Card>
      )}

      {screen === "text_reader" && (
        <Card>
          {data.text ? (
            <p className="text-sm text-ink-700">{data.text.body}</p>
          ) : (
            <p className="text-sm text-ink-500">Text unavailable.</p>
          )}
        </Card>
      )}

      {screen === "quiz_player" && (
        <Card>
          <h3 className="text-lg font-semibold text-ink-900">Quiz</h3>
          {data.quiz ? (
            <div className="mt-4 space-y-4">
              {data.quiz.questions.map((question) => (
                <div key={question.id} className="rounded-xl border border-surface-200 p-4">
                  <p className="text-sm font-medium text-ink-900">{question.question}</p>
                  <ul className="mt-2 text-sm text-ink-500">
                    {question.options.map((option) => (
                      <li key={option}>{option}</li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          ) : (
            <p className="mt-2 text-sm text-ink-500">Quiz unavailable.</p>
          )}
        </Card>
      )}

      {screen === "locked" && (
        <Card>
          <h3 className="text-lg font-semibold text-ink-900">Lesson locked</h3>
          <p className="mt-2 text-sm text-ink-500">{lockedMessage}</p>
        </Card>
      )}

      {screen === "completed" && (
        <Card>
          <h3 className="text-lg font-semibold text-ink-900">Lesson completed</h3>
          <p className="mt-2 text-sm text-ink-500">You can continue when you are ready.</p>
        </Card>
      )}

      {screen === "error" && (
        <Card>
          <h3 className="text-lg font-semibold text-ink-900">Unable to load lesson</h3>
          <p className="mt-2 text-sm text-ink-500">{data.error?.message ?? "Unexpected error."}</p>
        </Card>
      )}

      <div className="flex flex-wrap items-center gap-3">
        {primary && (
          <PrimaryCTA
            label={primary.label}
            href={primaryHref}
            disabled={!primaryHref}
          />
        )}
      </div>
    </div>
  );
}
