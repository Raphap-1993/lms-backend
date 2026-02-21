"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";

import { Card } from "@/components/Card";
import { LessonPlayerActionBar } from "@/components/student/LessonPlayerActionBar";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import type { LessonPlayerRead } from "@/lib/types";
import { cn } from "@/lib/utils";

type LessonQuizPlayerProps = {
  lessonId: string;
  courseId: string;
  enrollmentId: string;
  nextLessonId: string | null;
  nextLessonLocked: boolean;
  quiz: LessonPlayerRead["quiz"];
  canSubmitQuiz: boolean;
  primaryCta: LessonPlayerRead["ui_state"]["primary_cta"];
  secondaryCta: LessonPlayerRead["ui_state"]["secondary_cta"];
};

export function LessonQuizPlayer({
  lessonId,
  courseId,
  enrollmentId,
  nextLessonId,
  nextLessonLocked,
  quiz,
  canSubmitQuiz,
  primaryCta,
  secondaryCta
}: LessonQuizPlayerProps) {
  const questionIds = useMemo(() => quiz?.questions.map((question) => question.id) ?? [], [quiz]);
  const [answers, setAnswers] = useState<Record<string, string[]>>({});
  const [isSubmitted, setIsSubmitted] = useState(false);
  const [nextHref, setNextHref] = useState<string | null>(null);
  const [courseHref, setCourseHref] = useState<string | null>(null);
  const [timeLeftSeconds, setTimeLeftSeconds] = useState<number | null>(quiz?.time_limit_seconds ?? null);
  const [isTimerExpired, setIsTimerExpired] = useState(false);
  const submitQuizRef = useRef<((options?: { allowIncomplete?: boolean }) => void) | null>(null);
  const autoSubmitRef = useRef(false);
  const timeLimitSeconds = quiz?.time_limit_seconds ?? null;
  const isReadOnly = !canSubmitQuiz || isSubmitted || isTimerExpired;
  const readOnlyNote = isSubmitted
    ? "Quiz submitted. Your instructor will review your answers."
    : isTimerExpired
      ? "Time is up. Your quiz is being submitted for instructor review."
      : !canSubmitQuiz
        ? "Quiz completed. You can review the questions."
        : null;
  const resolvedPrimaryCta = isSubmitted
    ? { label: "Next lesson", action: "go_to_next" }
    : primaryCta;
  const resolvedSecondaryCta = isSubmitted
    ? { label: "Back to course", action: "go_back_to_course" }
    : secondaryCta;

  useEffect(() => {
    setTimeLeftSeconds(timeLimitSeconds ?? null);
    setIsTimerExpired(false);
    autoSubmitRef.current = false;
  }, [lessonId, timeLimitSeconds]);

  useEffect(() => {
    if (!timeLimitSeconds || isReadOnly) {
      return;
    }

    const deadline = Date.now() + timeLimitSeconds * 1000;

    const tick = () => {
      const remaining = Math.max(0, Math.ceil((deadline - Date.now()) / 1000));
      setTimeLeftSeconds(remaining);
      if (remaining <= 0 && !autoSubmitRef.current) {
        autoSubmitRef.current = true;
        setIsTimerExpired(true);
        submitQuizRef.current?.({ allowIncomplete: true });
      }
    };

    tick();
    const interval = window.setInterval(tick, 1000);
    return () => window.clearInterval(interval);
  }, [isReadOnly, timeLimitSeconds]);

  function formatTime(seconds: number | null): string {
    if (seconds === null) {
      return "";
    }
    const minutes = Math.floor(seconds / 60);
    const remainder = seconds % 60;
    const paddedSeconds = remainder.toString().padStart(2, "0");
    return `${minutes}:${paddedSeconds}`;
  }

  function handleOptionChange(questionId: string, option: string, allowMultiple: boolean) {
    setAnswers((prev) => {
      const existing = prev[questionId] ?? [];
      if (!allowMultiple) {
        return { ...prev, [questionId]: [option] };
      }
      const next = existing.includes(option)
        ? existing.filter((value) => value !== option)
        : [...existing, option];
      return { ...prev, [questionId]: next };
    });
  }

  if (!quiz) {
    return (
      <Card className="rounded-[24px] border-[#c5ddd0] bg-white p-5">
        <p className="text-sm text-[#61796d]">Quiz unavailable.</p>
      </Card>
    );
  }

  return (
    <div className="space-y-4">
      <Card className="rounded-[24px] border-[#c5ddd0] bg-white p-5">
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-lg font-semibold text-[#173f35]">Quiz</h3>
              <p className="text-sm text-[#61796d]">Answer each question to continue.</p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant="outline" className="border-[#cfe2d6] bg-[#f3f8f4] px-3 py-1 text-xs font-medium text-[#36564c]">
                Passing score {quiz.passing_score}%
              </Badge>
              {timeLimitSeconds ? (
                <Badge
                  variant="outline"
                  className={`rounded-full border px-3 py-1 text-xs font-medium ${
                    (timeLeftSeconds ?? 0) <= 60
                      ? "border-[#eab8a7] bg-[#fdf0ec] text-[#b84125]"
                      : "border-[#cfe2d6] bg-[#f3f8f4] text-[#36564c]"
                  }`}
                >
                  Time left {formatTime(timeLeftSeconds)}
                </Badge>
              ) : null}
            </div>
          </div>

          <div className="space-y-4">
            {quiz.questions.map((question) => {
              const allowMultiple = Boolean(question.allow_multiple);
              return (
                <div key={question.id} className="rounded-xl border border-[#cfe2d6] bg-[#f3f8f4] p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="text-sm font-semibold text-[#173f35]">{question.question}</p>
                    <span className="text-xs font-medium text-[#61796d]">
                      {allowMultiple ? "Multiple choice" : "Single choice"}
                    </span>
                  </div>
                  <div className="mt-3 space-y-2">
                    {question.options.map((option) => {
                      const selected = answers[question.id]?.includes(option) ?? false;
                      const baseClass =
                        "flex items-start gap-3 rounded-lg border px-3 py-2 text-sm transition";
                      const stateClass = selected
                        ? "border-[#99cdb1] bg-[#e3f3e9] text-[#214f3e]"
                        : "border-[#cfe2d6] bg-white text-[#34564b]";
                      const interactionClass = isReadOnly
                        ? "cursor-not-allowed opacity-70"
                        : "hover:bg-[#eef7f1]";
                      return (
                        <label key={option} className={`${baseClass} ${stateClass} ${interactionClass}`}>
                          <input
                            type={allowMultiple ? "checkbox" : "radio"}
                            name={`question-${question.id}`}
                            value={option}
                            checked={selected}
                            onChange={() => handleOptionChange(question.id, option, allowMultiple)}
                            disabled={isReadOnly}
                            className="mt-0.5 h-4 w-4 accent-[#1f5c0c]"
                          />
                          <span>{option}</span>
                        </label>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
          {readOnlyNote && (
            <Alert variant="aya">
              <AlertDescription>{readOnlyNote}</AlertDescription>
            </Alert>
          )}
        </div>
      </Card>

      <LessonPlayerActionBar
        lessonId={lessonId}
        courseId={courseId}
        enrollmentId={enrollmentId}
        nextLessonId={nextLessonId}
        nextLessonLocked={nextLessonLocked}
        primaryCta={resolvedPrimaryCta}
        secondaryCta={resolvedSecondaryCta}
        quizSubmission={{
          questionIds,
          getAnswers: () => answers
        }}
        onQuizSubmitReady={(submit) => {
          submitQuizRef.current = submit;
        }}
        onQuizSubmitted={(nextLessonHref, courseLink) => {
          setNextHref(nextLessonHref);
          setCourseHref(courseLink);
          setIsSubmitted(true);
        }}
      />

      {isSubmitted && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="quiz-submitted-title"
          className="fixed inset-0 z-[70] flex items-center justify-center bg-[#153325]/35 p-4"
        >
          <div className="w-full max-w-lg rounded-2xl border border-[#c5ddd0] bg-white p-5 shadow-[0_24px_48px_rgba(25,66,47,0.18)]">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-xs uppercase tracking-[0.12em] text-[#1f5c0c]">Submission received</p>
                <h3 id="quiz-submitted-title" className="text-xl font-semibold text-[#173f35]">
                  Your quiz is pending instructor review
                </h3>
                <p className="mt-2 text-sm text-[#61796d]">
                  Your answers were saved successfully. An instructor will evaluate your quiz. You can continue to the
                  next lesson now.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setIsSubmitted(false)}
                className={cn(buttonVariants({ variant: "aya-soft", size: "sm" }), "h-8")}
              >
                Close
              </button>
            </div>
            <div className="mt-5 flex flex-wrap gap-2">
              {nextHref && (
                <Link
                  href={nextHref}
                  className={buttonVariants({ variant: "aya", size: "sm" })}
                >
                  Next lesson
                </Link>
              )}
              {courseHref && (
                <Link
                  href={courseHref}
                  className={buttonVariants({ variant: "aya-soft", size: "sm" })}
                >
                  Back to course
                </Link>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
