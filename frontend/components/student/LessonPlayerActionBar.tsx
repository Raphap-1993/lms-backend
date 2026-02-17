"use client";

import { useRouter } from "next/navigation";
import { MouseEvent, useCallback, useEffect, useMemo, useState } from "react";

import { PrimaryCTA } from "@/components/PrimaryCTA";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import type { LessonPlayerRead, LessonProgressRead } from "@/lib/types";

type QuizSubmissionState = {
  questionIds: string[];
  getAnswers: () => Record<string, string[]>;
};

type QuizSubmitResponse = {
  accepted: boolean;
  event_id: string;
  progress: LessonProgressRead;
};

type LessonPlayerActionBarProps = {
  lessonId: string;
  courseId: string;
  enrollmentId: string;
  nextLessonId: string | null;
  nextLessonLocked?: boolean;
  primaryCta: LessonPlayerRead["ui_state"]["primary_cta"];
  secondaryCta: LessonPlayerRead["ui_state"]["secondary_cta"];
  quizSubmission?: QuizSubmissionState;
  onQuizSubmitReady?: (submit: (options?: { allowIncomplete?: boolean }) => void) => void;
  onQuizSubmitted?: (nextHref: string | null, courseHref: string) => void;
};

export function LessonPlayerActionBar({
  lessonId,
  courseId,
  enrollmentId,
  nextLessonId,
  nextLessonLocked = false,
  primaryCta,
  secondaryCta,
  quizSubmission,
  onQuizSubmitReady,
  onQuizSubmitted
}: LessonPlayerActionBarProps) {
  const router = useRouter();
  const [isPending, setIsPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const courseHref = useMemo(
    () => `/courses/${courseId}?enrollment_id=${enrollmentId}`,
    [courseId, enrollmentId]
  );
  const nextLessonHref = useMemo(
    () => (nextLessonId && !nextLessonLocked ? `/lessons/${nextLessonId}?enrollment_id=${enrollmentId}` : null),
    [enrollmentId, nextLessonId, nextLessonLocked]
  );
  const nextLessonSubmitHref = useMemo(
    () => (nextLessonId ? `/lessons/${nextLessonId}?enrollment_id=${enrollmentId}` : null),
    [enrollmentId, nextLessonId]
  );
  const currentLessonHref = useMemo(
    () => `/lessons/${lessonId}?enrollment_id=${enrollmentId}`,
    [enrollmentId, lessonId]
  );

  function resolveNavigationHref(action: string): string | null {
    if (action === "go_to_next") {
      return nextLessonSubmitHref ?? courseHref;
    }
    if (action === "go_back_to_course") {
      return courseHref;
    }
    if (action === "retry") {
      return currentLessonHref;
    }
    return null;
  }

  function focusMediaPanel() {
    const media = document.getElementById("lesson-media");
    if (!media) {
      return;
    }
    media.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  async function handleProgressCompletion(payload?: {
    quiz_answers?: Record<string, string[]>;
    score?: number;
  }): Promise<void> {
    setIsPending(true);
    setError(null);
    try {
      const response = await fetch("/api/progress/complete", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          enrollment_id: enrollmentId,
          lesson_id: lessonId,
          ...(payload ?? {})
        })
      });
      const body = (await response.json()) as LessonProgressRead | { detail?: string };
      if (!response.ok) {
        setError("detail" in body ? body.detail ?? "Unable to complete lesson." : "Unable to complete lesson.");
        return;
      }

      const result = body as LessonProgressRead;
      if (!result.is_completed) {
        const scoreLabel = typeof result.score === "number" ? `${result.score}%` : "0%";
        setError(`Quiz not passed yet. Score: ${scoreLabel}.`);
        return;
      }

      if (nextLessonSubmitHref) {
        router.push(nextLessonSubmitHref);
        return;
      }
      router.push(courseHref);
      router.refresh();
    } catch {
      setError("Unable to complete lesson right now.");
    } finally {
      setIsPending(false);
    }
  }

  async function handleQuizSubmission(answers: Record<string, string[]>): Promise<void> {
    setIsPending(true);
    setError(null);
    try {
      const response = await fetch("/api/quiz/submit", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          enrollment_id: enrollmentId,
          lesson_id: lessonId,
          quiz_answers: answers
        })
      });
      const body = (await response.json()) as QuizSubmitResponse | { detail?: string };
      if (!response.ok) {
        const detail = typeof body === "object" && body && "detail" in body ? body.detail : undefined;
        setError(detail ?? "Unable to submit quiz.");
        return;
      }

      const result = body as QuizSubmitResponse;
      if (!result.progress.is_completed) {
        const scoreLabel = typeof result.progress.score === "number" ? `${result.progress.score}%` : "0%";
        setError(`Quiz not passed yet. Score: ${scoreLabel}.`);
        return;
      }

      if (onQuizSubmitted) {
        onQuizSubmitted(nextLessonSubmitHref ?? null, courseHref);
        return;
      }

      if (nextLessonSubmitHref) {
        router.push(nextLessonSubmitHref);
        return;
      }
      router.push(courseHref);
      router.refresh();
    } catch {
      setError("Unable to submit quiz right now.");
    } finally {
      setIsPending(false);
    }
  }

  const submitQuiz = useCallback(
    async (options?: { allowIncomplete?: boolean }) => {
      if (isPending) {
        return;
      }
      if (!quizSubmission) {
        setError("Quiz answers are not available.");
        return;
      }
      const answers = quizSubmission.getAnswers();
      const unanswered = quizSubmission.questionIds.filter((questionId) => !answers[questionId]?.length);
      if (unanswered.length > 0 && !options?.allowIncomplete) {
        setError("Please answer every question before submitting.");
        return;
      }
      await handleQuizSubmission(answers);
    },
    [quizSubmission, handleQuizSubmission, isPending]
  );

  useEffect(() => {
    if (!onQuizSubmitReady) {
      return;
    }
    onQuizSubmitReady(submitQuiz);
  }, [onQuizSubmitReady, submitQuiz]);

  function handleActionClick(event: MouseEvent<HTMLAnchorElement | HTMLButtonElement>, action: string) {
    if (action === "play" || action === "resume") {
      event.preventDefault();
      focusMediaPanel();
      return;
    }
    if (action === "mark_complete") {
      event.preventDefault();
      void handleProgressCompletion();
      return;
    }
    if (action === "submit_quiz") {
      event.preventDefault();
      void submitQuiz();
    }
  }

  function renderCta(cta: LessonPlayerRead["ui_state"]["primary_cta"], variant: "primary" | "secondary") {
    if (!cta) {
      return null;
    }

    const href = resolveNavigationHref(cta.action);
    const isActionPending = isPending && (cta.action === "mark_complete" || cta.action === "submit_quiz");

    if (variant === "primary") {
      return (
        <PrimaryCTA
          label={isActionPending ? "Saving..." : cta.label}
          href={href}
          onClick={(event) => handleActionClick(event, cta.action)}
          variant="aya-solid"
          disabled={isActionPending}
        />
      );
    }

    return (
      <Button
        type="button"
        variant="aya-soft"
        onClick={(event) => {
          if (href) {
            router.push(href);
            return;
          }
          handleActionClick(event, cta.action);
        }}
        disabled={isActionPending}
      >
        {isActionPending ? "Saving..." : cta.label}
      </Button>
    );
  }

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center gap-3">
        {renderCta(primaryCta, "primary")}
        {renderCta(secondaryCta, "secondary")}
      </div>
      {error && (
        <Alert variant="destructive" className="py-2">
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}
    </div>
  );
}
