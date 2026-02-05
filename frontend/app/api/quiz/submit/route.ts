import { NextRequest, NextResponse } from "next/server";

import { getSessionFromRequest, hasValidSession } from "@/lib/auth";
import { BackendApiError, captureLearningEvent, completeLessonProgress } from "@/lib/api";
import type { LearningEventCreate } from "@/lib/types";

type QuizSubmitResponse = {
  accepted: boolean;
  event_id: string;
  progress: {
    enrollment_id: string;
    lesson_id: string;
    lesson_type: "video" | "text" | "quiz";
    is_completed: boolean;
    score: number | null;
    completed_at: string | null;
  };
};

export async function POST(request: NextRequest): Promise<NextResponse> {
  const session = getSessionFromRequest(request);
  if (!hasValidSession(session)) {
    return NextResponse.json({ detail: "Unauthorized" }, { status: 401 });
  }

  try {
    const payload = await parsePayload(request);
    if (!payload) {
      return NextResponse.json({ detail: "Invalid quiz submission payload" }, { status: 422 });
    }

    const eventPayload: LearningEventCreate = {
      event_type: "quiz_submitted",
      user_id: session.userId,
      enrollment_id: payload.enrollment_id,
      lesson_id: payload.lesson_id,
      payload: payload.quiz_answers ? { answers: payload.quiz_answers, score: 0 } : { score: 0 },
      occurred_at: new Date().toISOString()
    };

    const event = await captureLearningEvent(eventPayload, session.accessToken);
    const progress = await completeLessonProgress(
      {
        enrollment_id: payload.enrollment_id,
        lesson_id: payload.lesson_id,
        manual_review: true
      },
      session.accessToken
    );

    const response: QuizSubmitResponse = {
      accepted: event.accepted,
      event_id: event.event_id,
      progress
    };
    return NextResponse.json(response, { status: 200 });
  } catch (error) {
    return handleQuizSubmitError(error);
  }
}

async function parsePayload(request: NextRequest): Promise<{
  enrollment_id: string;
  lesson_id: string;
  quiz_answers: Record<string, string[]> | null;
} | null> {
  const payload = (await request.json()) as {
    enrollment_id?: unknown;
    lesson_id?: unknown;
    quiz_answers?: unknown;
  };

  if (typeof payload.enrollment_id !== "string" || typeof payload.lesson_id !== "string") {
    return null;
  }
  const enrollmentId = payload.enrollment_id.trim();
  const lessonId = payload.lesson_id.trim();
  if (!enrollmentId || !lessonId) {
    return null;
  }

  let quizAnswers: Record<string, string[]> | null = null;
  if (payload.quiz_answers !== undefined && payload.quiz_answers !== null) {
    if (typeof payload.quiz_answers !== "object" || Array.isArray(payload.quiz_answers)) {
      return null;
    }
    const entries = Object.entries(payload.quiz_answers as Record<string, unknown>);
    if (entries.length > 0) {
      quizAnswers = normalizeQuizAnswers(payload.quiz_answers);
      if (!quizAnswers) {
        return null;
      }
    }
  }

  return {
    enrollment_id: enrollmentId,
    lesson_id: lessonId,
    quiz_answers: quizAnswers
  };
}

function normalizeQuizAnswers(rawAnswers: unknown): Record<string, string[]> | null {
  if (rawAnswers === null || rawAnswers === undefined) {
    return null;
  }
  if (typeof rawAnswers !== "object" || Array.isArray(rawAnswers)) {
    return null;
  }

  const normalized: Record<string, string[]> = {};
  for (const [questionId, value] of Object.entries(rawAnswers as Record<string, unknown>)) {
    if (!questionId.trim()) {
      return null;
    }
    if (!Array.isArray(value) || value.length === 0) {
      return null;
    }
    const answers: string[] = [];
    for (const option of value) {
      if (typeof option !== "string" || !option.trim()) {
        return null;
      }
      answers.push(option);
    }
    normalized[questionId] = answers;
  }

  return Object.keys(normalized).length > 0 ? normalized : null;
}

function handleQuizSubmitError(error: unknown): NextResponse {
  if (error instanceof SyntaxError) {
    return NextResponse.json({ detail: "Invalid JSON payload" }, { status: 400 });
  }

  if (error instanceof BackendApiError) {
    return NextResponse.json({ detail: error.message }, { status: error.status });
  }

  return NextResponse.json({ detail: "Quiz submission failed" }, { status: 500 });
}
