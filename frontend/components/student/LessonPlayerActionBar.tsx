"use client";

import { useRouter } from "next/navigation";
import { MouseEvent, useMemo, useState } from "react";

import { PrimaryCTA } from "@/components/PrimaryCTA";
import type { LessonPlayerRead } from "@/lib/types";

type LessonPlayerActionBarProps = {
  lessonId: string;
  courseId: string;
  enrollmentId: string;
  nextLessonId: string | null;
  primaryCta: LessonPlayerRead["ui_state"]["primary_cta"];
  secondaryCta: LessonPlayerRead["ui_state"]["secondary_cta"];
};

export function LessonPlayerActionBar({
  lessonId,
  courseId,
  enrollmentId,
  nextLessonId,
  primaryCta,
  secondaryCta
}: LessonPlayerActionBarProps) {
  const router = useRouter();
  const [isPending, setIsPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const courseHref = useMemo(
    () => `/courses/${courseId}?enrollment_id=${enrollmentId}`,
    [courseId, enrollmentId]
  );
  const nextLessonHref = useMemo(
    () => (nextLessonId ? `/lessons/${nextLessonId}?enrollment_id=${enrollmentId}` : null),
    [enrollmentId, nextLessonId]
  );
  const currentLessonHref = useMemo(
    () => `/lessons/${lessonId}?enrollment_id=${enrollmentId}`,
    [enrollmentId, lessonId]
  );

  function resolveNavigationHref(action: string): string | null {
    if (action === "go_to_next") {
      return nextLessonHref ?? courseHref;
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

  async function handleProgressCompletion(action: "mark_complete"): Promise<void> {
    setIsPending(true);
    setError(null);
    try {
      const response = await fetch("/api/progress/complete", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          enrollment_id: enrollmentId,
          lesson_id: lessonId
        })
      });
      const body = (await response.json()) as { detail?: string };
      if (!response.ok) {
        setError(body.detail ?? "Unable to complete lesson.");
        return;
      }

      if (nextLessonHref) {
        router.push(nextLessonHref);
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

  function handleActionClick(event: MouseEvent<HTMLAnchorElement | HTMLButtonElement>, action: string) {
    if (action === "play" || action === "resume") {
      event.preventDefault();
      focusMediaPanel();
      return;
    }
    if (action === "mark_complete") {
      event.preventDefault();
      void handleProgressCompletion("mark_complete");
      return;
    }
    if (action === "submit_quiz") {
      event.preventDefault();
      setError("Quiz submission flow will be enabled in the next milestone step.");
    }
  }

  function renderCta(cta: LessonPlayerRead["ui_state"]["primary_cta"], variant: "primary" | "secondary") {
    if (!cta) {
      return null;
    }

    const href = resolveNavigationHref(cta.action);
    const isActionPending = isPending && cta.action === "mark_complete";

    if (variant === "primary") {
      return (
        <PrimaryCTA
          label={isActionPending ? "Completing..." : cta.label}
          href={href}
          onClick={(event) => handleActionClick(event, cta.action)}
          disabled={isActionPending}
        />
      );
    }

    return (
      <button
        type="button"
        onClick={(event) => {
          if (href) {
            router.push(href);
            return;
          }
          handleActionClick(event, cta.action);
        }}
        disabled={isActionPending}
        className="inline-flex items-center justify-center rounded-xl border border-surface-200 bg-white px-4 py-2 text-sm font-medium text-ink-700 transition hover:bg-surface-100 disabled:cursor-not-allowed disabled:opacity-70"
      >
        {isActionPending ? "Completing..." : cta.label}
      </button>
    );
  }

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center gap-3">
        {renderCta(primaryCta, "primary")}
        {renderCta(secondaryCta, "secondary")}
      </div>
      {error && <p className="text-xs text-rose-700">{error}</p>}
    </div>
  );
}
