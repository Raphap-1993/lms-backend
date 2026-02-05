import { NextRequest, NextResponse } from "next/server";

import { getSessionFromRequest, hasValidSession } from "@/lib/auth";
import { BackendApiError, completeLessonProgress } from "@/lib/api";
import type { LessonCompleteRequest } from "@/lib/types";

export async function POST(request: NextRequest): Promise<NextResponse> {
  const session = getSessionFromRequest(request);
  if (!hasValidSession(session)) {
    return NextResponse.json({ detail: "Unauthorized" }, { status: 401 });
  }

  try {
    const payload = await parsePayload(request);
    if (!payload) {
      return NextResponse.json({ detail: "Invalid completion payload" }, { status: 422 });
    }

    const result = await completeLessonProgress(payload, session.accessToken);
    return NextResponse.json(result, { status: 200 });
  } catch (error) {
    return handleProgressError(error);
  }
}

async function parsePayload(request: NextRequest): Promise<LessonCompleteRequest | null> {
  const payload = (await request.json()) as {
    enrollment_id?: unknown;
    lesson_id?: unknown;
    score?: unknown;
    quiz_answers?: unknown;
    manual_review?: unknown;
  };

  if (typeof payload.enrollment_id !== "string" || typeof payload.lesson_id !== "string") {
    return null;
  }

  const enrollmentId = payload.enrollment_id.trim();
  const lessonId = payload.lesson_id.trim();
  if (!enrollmentId || !lessonId) {
    return null;
  }

  const body: LessonCompleteRequest = {
    enrollment_id: enrollmentId,
    lesson_id: lessonId
  };

  if (typeof payload.score === "number" && Number.isInteger(payload.score)) {
    body.score = payload.score;
  }

  if (payload.quiz_answers !== undefined) {
    const normalized = normalizeQuizAnswers(payload.quiz_answers);
    if (!normalized) {
      return null;
    }
    body.quiz_answers = normalized;
  }

  if (typeof payload.manual_review === "boolean") {
    body.manual_review = payload.manual_review;
  }

  return body;
}

function normalizeQuizAnswers(rawAnswers: unknown): Record<string, string[]> | null {
  if (rawAnswers === null) {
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
    if (!Array.isArray(value)) {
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

  return normalized;
}

function handleProgressError(error: unknown): NextResponse {
  if (error instanceof SyntaxError) {
    return NextResponse.json({ detail: "Invalid JSON payload" }, { status: 400 });
  }

  if (error instanceof BackendApiError) {
    return NextResponse.json({ detail: error.message }, { status: error.status });
  }

  return NextResponse.json({ detail: "Progress completion request failed" }, { status: 500 });
}
