import Link from "next/link";

import { Card } from "@/components/Card";
import { RichTextContent } from "@/components/editor/RichTextContent";
import { PageState } from "@/components/PageState";
import { LessonPlayerActionBar } from "@/components/student/LessonPlayerActionBar";
import { LessonQuizPlayer } from "@/components/student/LessonQuizPlayer";
import { WorkspaceHeader } from "@/components/WorkspaceHeader";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { getCourseCurriculum, getLessonPlayer } from "@/lib/api";
import { resolvePageErrorCopy } from "@/lib/error-copy";
import { cn } from "@/lib/utils";

const lessonTypeLabels: Record<string, string> = {
  video: "Video",
  text: "Text",
  quiz: "Quiz"
};
const CURRICULUM_FETCH_TIMEOUT_MS = 4000;

export default async function LessonPlayerPage({
  params,
  searchParams
}: {
  params: { lessonId: string };
  searchParams?: { enrollment_id?: string; course_id?: string };
}) {
  const enrollmentId = searchParams?.enrollment_id;
  const hintedCourseId = searchParams?.course_id?.trim() || null;

  if (!enrollmentId) {
    return (
      <PageState
        title="Lesson player"
        description="Open this lesson from a course to include an enrollment reference."
        action={{ href: "/courses", label: "Back to courses" }}
      />
    );
  }

  const lessonPlayerPromise = getLessonPlayer(params.lessonId, enrollmentId);
  const hintedCurriculumPromise = hintedCourseId
    ? getCourseCurriculumWithTimeout(hintedCourseId, enrollmentId)
    : Promise.resolve(null);

  let data: Awaited<ReturnType<typeof getLessonPlayer>>;
  try {
    data = await lessonPlayerPromise;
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
  const lockedMessage = data.gating.message ?? "This lesson is locked.";
  const isImmersiveView = screen === "video_player" || screen === "text_reader";
  const videoDownloadUrl = resolveSafeExternalUrl(data.video?.download_url ?? null);
  const videoDownloadLabel = data.video?.download_label?.trim() || "Download resource";

  const courseHref = `/courses/${data.course_id}?enrollment_id=${enrollmentId}`;
  const lessonHrefSuffix = `enrollment_id=${encodeURIComponent(enrollmentId)}&course_id=${encodeURIComponent(data.course_id)}`;
  const nextLessonLocked = data.next_hint?.is_locked ?? false;

  let curriculum: Awaited<ReturnType<typeof getCourseCurriculum>> | null = await hintedCurriculumPromise;
  if (curriculum && curriculum.course.id !== data.course_id) {
    curriculum = null;
  }
  if (!curriculum) {
    curriculum = await getCourseCurriculumWithTimeout(data.course_id, enrollmentId);
  }

  const totalLessons = curriculum
    ? curriculum.sections.reduce((count, section) => count + section.lessons.length, 0)
    : null;

  return (
    <div className="space-y-4 pb-4">
      <WorkspaceHeader
        eyebrow="Lesson player"
        title={data.title}
        description={lessonTypeLabels[data.lesson_type] ?? data.lesson_type}
        variant="student_aya"
        actions={
          <Link href={courseHref} className={buttonVariants({ variant: "aya-soft", size: "sm" })}>
            Back to course
          </Link>
        }
      />

      <div className={cn("grid gap-4", isImmersiveView ? "2xl:grid-cols-1" : "2xl:grid-cols-[minmax(0,1fr)_330px]")}>
        <div className="space-y-4">
          {screen === "video_player" && (
            <Card className="rounded-[24px] border-[#c5ddd0] bg-white p-4 xl:p-6">
              <div id="lesson-media" />
              {data.video ? (
                <div className="space-y-3">
                  <div className="aspect-video min-h-[360px] w-full overflow-hidden rounded-xl border border-[#cae0d3] bg-black 2xl:min-h-[560px]">
                    <iframe
                      src={`https://iframe.videodelivery.net/${data.video.stream_id}`}
                      title={data.title}
                      className="h-full w-full border-0"
                      allow="accelerometer; gyroscope; autoplay; encrypted-media; picture-in-picture;"
                      allowFullScreen
                    />
                  </div>
                  <p className="text-xs text-[#61796d]">
                    If playback fails, verify Cloudflare stream status is ready and lesson metadata is attached.
                  </p>
                  {videoDownloadUrl && (
                    <div>
                      <a
                        href={videoDownloadUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className={buttonVariants({ variant: "aya-soft", size: "sm" })}
                      >
                        {videoDownloadLabel}
                      </a>
                    </div>
                  )}
                </div>
              ) : (
                <p className="text-sm text-[#61796d]">Video unavailable.</p>
              )}
            </Card>
          )}

          {screen === "text_reader" && (
            <Card className="rounded-[24px] border-[#c5ddd0] bg-white p-6 2xl:p-8">
              {data.text ? (
                <RichTextContent body={data.text.body} />
              ) : (
                <p className="text-sm text-[#61796d]">Text unavailable.</p>
              )}
            </Card>
          )}

          {screen === "quiz_player" && (
            <LessonQuizPlayer
              lessonId={params.lessonId}
              courseId={data.course_id}
              enrollmentId={enrollmentId}
              nextLessonId={data.next_hint?.lesson_id ?? null}
              nextLessonLocked={nextLessonLocked}
              quiz={data.quiz}
              canSubmitQuiz={data.allowed_actions.can_submit_quiz}
              primaryCta={data.ui_state.primary_cta}
              secondaryCta={data.ui_state.secondary_cta}
            />
          )}

          {screen === "locked" && (
            <Card className="rounded-[24px] border-[#c5ddd0] bg-white p-5">
              <h3 className="text-lg font-semibold text-[#173f35]">Lesson locked</h3>
              <p className="mt-2 text-sm text-[#61796d]">{lockedMessage}</p>
            </Card>
          )}

          {screen === "completed" && (
            <Card className="rounded-[24px] border-[#c5ddd0] bg-white p-5">
              <h3 className="text-lg font-semibold text-[#173f35]">Lesson completed</h3>
              <p className="mt-2 text-sm text-[#61796d]">You can continue when you are ready.</p>
            </Card>
          )}

          {screen === "error" && (
            <Card className="rounded-[24px] border-[#c5ddd0] bg-white p-5">
              <h3 className="text-lg font-semibold text-[#173f35]">Unable to load lesson</h3>
              <p className="mt-2 text-sm text-[#61796d]">{data.error?.message ?? "Unexpected error."}</p>
            </Card>
          )}

          {screen !== "quiz_player" && (
            <Card className="rounded-[24px] border-[#c5ddd0] bg-white px-4 py-3">
              <LessonPlayerActionBar
                lessonId={params.lessonId}
                courseId={data.course_id}
                enrollmentId={enrollmentId}
                nextLessonId={data.next_hint?.lesson_id ?? null}
                nextLessonLocked={nextLessonLocked}
                primaryCta={data.ui_state.primary_cta}
                secondaryCta={data.ui_state.secondary_cta}
              />
            </Card>
          )}
        </div>

        <aside className={cn("space-y-4", !isImmersiveView && "2xl:sticky 2xl:top-28 2xl:self-start")}>
          <Card className="rounded-[24px] border-[#c5ddd0] bg-white p-5">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-xs uppercase tracking-[0.14em] text-[#6f8578]">Course content</p>
                <h3 className="mt-1 text-xl font-semibold text-[#173f35]">Learning path</h3>
                {totalLessons !== null && (
                  <p className="mt-1 text-xs text-[#61796d]">
                    {curriculum?.sections.length ?? 0} sections - {totalLessons} lessons
                  </p>
                )}
              </div>
              <Link href={courseHref} className="text-xs font-medium text-[#1f5c0c] underline-offset-2 hover:underline">
                Curriculum
              </Link>
            </div>

            <div className="mt-4 space-y-3">
              {!curriculum && <p className="text-sm text-[#61796d]">Course content unavailable right now.</p>}
              {curriculum?.sections.map((section) => (
                <div key={section.id} className="space-y-2 rounded-xl border border-[#cbe0d4] bg-[#f3f8f5] p-3">
                  <p className="text-xs uppercase tracking-[0.1em] text-[#6d8477]">Module {section.order_index}</p>
                  <p className="text-sm font-semibold text-[#173f35]">{section.title}</p>
                  <div className="space-y-1.5">
                    {section.lessons.map((lesson) => {
                      const isCurrent = lesson.id === params.lessonId;
                      const isLocked = lesson.lesson_state === "locked" || lesson.is_locked;
                      const lessonHref = `/lessons/${lesson.id}?${lessonHrefSuffix}`;
                      const rowClasses = cn(
                        "flex items-center justify-between rounded-lg px-2 py-1.5 text-xs",
                        isCurrent
                          ? "bg-[#dfeee5] font-semibold text-[#1f5c3e]"
                          : "bg-white text-[#35554a]",
                        !isCurrent && !isLocked && "transition hover:bg-[#eaf4ee]"
                      );

                      const content = (
                        <>
                          <span className="truncate">{lesson.title}</span>
                          <span className="text-[10px] uppercase tracking-[0.08em] text-[#6f8578]">
                            {lessonTypeLabels[lesson.lesson_type] ?? lesson.lesson_type}
                          </span>
                        </>
                      );

                      if (isLocked) {
                        return (
                          <div key={lesson.id} className={rowClasses}>
                            {content}
                          </div>
                        );
                      }

                      return (
                        <Link key={lesson.id} href={lessonHref} className={rowClasses}>
                          {content}
                        </Link>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>

            <div className="mt-4">
              <Badge variant="outline" className="border-[#c4dbcf] bg-[#eef7f1] text-[#34554a]">
                Current lesson: {lessonTypeLabels[data.lesson_type] ?? data.lesson_type}
              </Badge>
              <Badge variant="outline" className="aya-warm-soft ml-2">
                Focus mode
              </Badge>
            </div>
          </Card>
        </aside>
      </div>
    </div>
  );
}

function resolveSafeExternalUrl(raw: string | null): string | null {
  if (!raw) {
    return null;
  }

  try {
    const parsed = new URL(raw);
    if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
      return null;
    }
    return parsed.toString();
  } catch {
    return null;
  }
}

async function getCourseCurriculumWithTimeout(
  courseId: string,
  enrollmentId: string
): Promise<Awaited<ReturnType<typeof getCourseCurriculum>> | null> {
  try {
    return await withTimeout(
      getCourseCurriculum(courseId, enrollmentId),
      CURRICULUM_FETCH_TIMEOUT_MS
    );
  } catch {
    return null;
  }
}

function withTimeout<T>(promise: Promise<T>, timeoutMs: number): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timeoutHandle = setTimeout(() => reject(new Error("Request timed out")), timeoutMs);
    promise.then(
      (value) => {
        clearTimeout(timeoutHandle);
        resolve(value);
      },
      (error: unknown) => {
        clearTimeout(timeoutHandle);
        reject(error);
      }
    );
  });
}
