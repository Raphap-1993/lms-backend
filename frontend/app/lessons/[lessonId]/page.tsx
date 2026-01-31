"use client";

import { useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";

import { Card } from "@/components/Card";
import { PrimaryCTA } from "@/components/PrimaryCTA";
import { Skeleton } from "@/components/Skeleton";
import { getLessonPlayer } from "@/lib/api";
import type { LessonPlayerRead } from "@/lib/types";

const ctaRoutes: Record<string, (data: LessonPlayerRead, enrollmentId?: string) => string | null> = {
  go_to_next: (data, enrollmentId) =>
    data.next_hint && !data.next_hint.is_locked && enrollmentId
      ? `/lessons/${data.next_hint.lesson_id}?enrollment_id=${enrollmentId}`
      : null,
  go_back_to_course: (data, enrollmentId) =>
    enrollmentId ? `/courses/${data.course_id}?enrollment_id=${enrollmentId}` : null
};

export default function LessonPlayerPage({ params }: { params: { lessonId: string } }) {
  const searchParams = useSearchParams();
  const enrollmentId = searchParams.get("enrollment_id") ?? undefined;

  const [data, setData] = useState<LessonPlayerRead | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!enrollmentId) {
      setError("Missing enrollment_id");
      return;
    }

    getLessonPlayer(params.lessonId, enrollmentId)
      .then(setData)
      .catch(() => setError("Unable to load lesson"));
  }, [enrollmentId, params.lessonId]);

  if (error) {
    return (
      <Card>
        <h1 className="text-2xl font-semibold text-ink-900">Lesson Player</h1>
        <p className="mt-2 text-sm text-ink-500">{error}</p>
      </Card>
    );
  }

  if (!data) {
    return (
      <div className="space-y-8">
        <header className="space-y-3">
          <Skeleton className="h-7 w-56" />
          <Skeleton className="h-4 w-20" />
        </header>

        <Card>
          <Skeleton className="h-64 w-full" />
        </Card>

        <div className="flex items-center gap-3">
          <Skeleton className="h-9 w-32" />
        </div>
      </div>
    );
  }

  const screen = data.ui_state.screen;
  const primary = data.ui_state.primary_cta;
  const primaryHref = primary?.action ? ctaRoutes[primary.action]?.(data, enrollmentId) ?? null : null;
  const lockedMessage = data.gating.message ?? "This lesson is locked.";

  return (
    <div className="space-y-8">
      <header>
        <h1 className="text-3xl font-semibold text-ink-900">{data.title}</h1>
        <p className="mt-2 text-sm text-ink-500">{data.lesson_type}</p>
      </header>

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
          <h2 className="text-lg font-semibold text-ink-900">Quiz</h2>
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
          <h2 className="text-lg font-semibold text-ink-900">Lesson locked</h2>
          <p className="mt-2 text-sm text-ink-500">{lockedMessage}</p>
        </Card>
      )}

      {screen === "completed" && (
        <Card>
          <h2 className="text-lg font-semibold text-ink-900">Lesson completed</h2>
          <p className="mt-2 text-sm text-ink-500">You can continue when you are ready.</p>
        </Card>
      )}

      {screen === "error" && (
        <Card>
          <h2 className="text-lg font-semibold text-ink-900">Unable to load lesson</h2>
          <p className="mt-2 text-sm text-ink-500">{data.error?.message ?? "Unexpected error."}</p>
        </Card>
      )}

      <div className="flex flex-wrap items-center gap-3">
        {primary && (
          <PrimaryCTA
            label={primary.label}
            href={primaryHref}
            disabled={!primaryHref && primary.action !== "retry"}
            onClick={primary.action === "retry" ? () => window.location.reload() : undefined}
          />
        )}
      </div>

    </div>
  );
}
