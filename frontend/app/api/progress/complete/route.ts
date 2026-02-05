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

  return body;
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
