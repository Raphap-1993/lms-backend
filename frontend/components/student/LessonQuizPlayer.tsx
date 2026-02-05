"use client";

import { useEffect, useMemo, useRef, useState } from "react";

import { Card } from "@/components/Card";
import { LessonPlayerActionBar } from "@/components/student/LessonPlayerActionBar";
import type { LessonPlayerRead } from "@/lib/types";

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
    ? "Quiz enviado. Puedes revisar las preguntas."
    : isTimerExpired
      ? "Se acabo el tiempo. Enviaremos tu quiz para revision."
      : !canSubmitQuiz
        ? "Quiz completed. You can review the questions."
        : null;
  const resolvedPrimaryCta = isSubmitted
    ? { label: "Siguiente leccion", action: "go_to_next" }
    : primaryCta;
  const resolvedSecondaryCta = isSubmitted
    ? { label: "Volver al curso", action: "go_back_to_course" }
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
      <Card>
        <p className="text-sm text-ink-500">Quiz unavailable.</p>
      </Card>
    );
  }

  return (
    <div className="space-y-4">
      <Card>
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-lg font-semibold text-ink-900">Quiz</h3>
              <p className="text-sm text-ink-500">Answer each question to continue.</p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded-full border border-surface-200 px-3 py-1 text-xs font-medium text-ink-600">
                Passing score {quiz.passing_score}%
              </span>
              {timeLimitSeconds ? (
                <span
                  className={`rounded-full border px-3 py-1 text-xs font-medium ${
                    (timeLeftSeconds ?? 0) <= 60
                      ? "border-rose-200 bg-rose-50 text-rose-700"
                      : "border-surface-200 bg-white text-ink-600"
                  }`}
                >
                  Time left {formatTime(timeLeftSeconds)}
                </span>
              ) : null}
            </div>
          </div>

          <div className="space-y-4">
            {quiz.questions.map((question) => {
              const allowMultiple = Boolean(question.allow_multiple);
              return (
                <div key={question.id} className="rounded-xl border border-surface-200 p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="text-sm font-semibold text-ink-900">{question.question}</p>
                    <span className="text-xs font-medium text-ink-500">
                      {allowMultiple ? "Multiple choice" : "Single choice"}
                    </span>
                  </div>
                  <div className="mt-3 space-y-2">
                    {question.options.map((option) => {
                      const selected = answers[question.id]?.includes(option) ?? false;
                      const baseClass =
                        "flex items-start gap-3 rounded-lg border px-3 py-2 text-sm text-ink-700 transition";
                      const stateClass = selected
                        ? "border-brand-300 bg-brand-50"
                        : "border-surface-200 bg-white";
                      const interactionClass = isReadOnly
                        ? "cursor-not-allowed opacity-70"
                        : "hover:bg-surface-50";
                      return (
                        <label key={option} className={`${baseClass} ${stateClass} ${interactionClass}`}>
                          <input
                            type={allowMultiple ? "checkbox" : "radio"}
                            name={`question-${question.id}`}
                            value={option}
                            checked={selected}
                            onChange={() => handleOptionChange(question.id, option, allowMultiple)}
                            disabled={isReadOnly}
                            className="mt-0.5 h-4 w-4 text-brand-600"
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
          {readOnlyNote && <p className="text-xs text-ink-500">{readOnlyNote}</p>}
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
          className="fixed inset-0 z-[70] flex items-center justify-center bg-ink-900/35 p-4"
        >
          <div className="w-full max-w-lg rounded-2xl border border-white/70 bg-white p-5 shadow-soft">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-xs uppercase tracking-[0.12em] text-brand-700">Quiz enviado</p>
                <h3 id="quiz-submitted-title" className="text-xl font-semibold text-ink-900">
                  Gracias, tu respuesta ya esta en revision
                </h3>
                <p className="mt-2 text-sm text-ink-600">
                  El docente la evaluara y veras el resultado en tu panel. Puedes continuar con la siguiente leccion
                  mientras tanto.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setIsSubmitted(false)}
                className="rounded-xl border border-surface-200 px-3 py-1 text-sm font-medium text-ink-700 transition hover:bg-surface-100"
              >
                Cerrar
              </button>
            </div>
            <div className="mt-5 flex flex-wrap gap-2">
              {nextHref && (
                <a
                  href={nextHref}
                  className="inline-flex items-center rounded-xl bg-aya-gradient px-4 py-2 text-sm font-semibold text-white shadow-float transition hover:translate-y-[-1px]"
                >
                  Siguiente leccion
                </a>
              )}
              {courseHref && (
                <a
                  href={courseHref}
                  className="inline-flex items-center rounded-xl border border-surface-200 bg-white px-4 py-2 text-sm font-medium text-ink-700 transition hover:bg-surface-100"
                >
                  Volver al curso
                </a>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
