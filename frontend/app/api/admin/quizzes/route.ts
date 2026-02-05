import { NextRequest, NextResponse } from "next/server";

import { AUTH_ROLES, getSessionFromRequest, hasValidSession } from "@/lib/auth";
import { BackendApiError, createInternalAdminQuiz, listInternalAdminQuizzes } from "@/lib/api";
import { logTelemetry } from "@/lib/telemetry";
import type { InternalAdminQuizCreateRequest } from "@/lib/types";

export async function GET(request: NextRequest): Promise<NextResponse> {
  const session = getSessionFromRequest(request);
  if (!hasValidSession(session)) {
    return NextResponse.json({ detail: "Unauthorized" }, { status: 401 });
  }
  if (session.role !== AUTH_ROLES.ADMIN) {
    return NextResponse.json({ detail: "Forbidden" }, { status: 403 });
  }

  try {
    const filters = parseListQuery(request);
    const payload = await listInternalAdminQuizzes({
      page: filters.page,
      pageSize: filters.pageSize,
      query: filters.query,
      sectionId: filters.sectionId,
      courseId: filters.courseId,
      accessToken: session.accessToken
    });
    return NextResponse.json(payload, { status: 200 });
  } catch (error) {
    return handleAdminQuizzesError("list", error);
  }
}

export async function POST(request: NextRequest): Promise<NextResponse> {
  const session = getSessionFromRequest(request);
  if (!hasValidSession(session)) {
    return NextResponse.json({ detail: "Unauthorized" }, { status: 401 });
  }
  if (session.role !== AUTH_ROLES.ADMIN) {
    return NextResponse.json({ detail: "Forbidden" }, { status: 403 });
  }

  try {
    const payload = await parseCreatePayload(request);
    if (!payload) {
      return NextResponse.json({ detail: "Invalid quiz payload" }, { status: 422 });
    }

    const quiz = await createInternalAdminQuiz(payload, session.accessToken);
    logTelemetry("admin.quizzes.create.success", { sectionId: payload.section_id });
    return NextResponse.json(quiz, { status: 201 });
  } catch (error) {
    return handleAdminQuizzesError("create", error);
  }
}

async function parseCreatePayload(request: NextRequest): Promise<InternalAdminQuizCreateRequest | null> {
  const payload = (await request.json()) as {
    section_id?: unknown;
    title?: unknown;
    content?: unknown;
    order_index?: unknown;
    is_required?: unknown;
  };

  const sectionId = typeof payload.section_id === "string" ? payload.section_id.trim() : "";
  const title = typeof payload.title === "string" ? payload.title.trim() : "";
  const content = isRecord(payload.content) ? payload.content : null;
  const hasOrderIndex = typeof payload.order_index !== "undefined" && payload.order_index !== null;
  const orderIndex = hasOrderIndex && typeof payload.order_index === "number" && Number.isInteger(payload.order_index)
    ? payload.order_index
    : null;
  const isRequired = typeof payload.is_required === "boolean" ? payload.is_required : true;

  if (!sectionId || !title || !content) {
    return null;
  }
  if (hasOrderIndex && (orderIndex === null || orderIndex <= 0)) {
    return null;
  }

  return {
    section_id: sectionId,
    title,
    content,
    is_required: isRequired,
    ...(orderIndex !== null ? { order_index: orderIndex } : {})
  };
}

function parseListQuery(request: NextRequest): {
  page: number;
  pageSize: number;
  query: string | null;
  sectionId: string | null;
  courseId: string | null;
} {
  const pageValue = Number.parseInt(request.nextUrl.searchParams.get("page") ?? "1", 10);
  const pageSizeValue = Number.parseInt(request.nextUrl.searchParams.get("page_size") ?? "20", 10);
  const query = request.nextUrl.searchParams.get("q")?.trim() || null;
  const sectionId = request.nextUrl.searchParams.get("section_id")?.trim() || null;
  const courseId = request.nextUrl.searchParams.get("course_id")?.trim() || null;

  const page = Number.isFinite(pageValue) && pageValue > 0 ? pageValue : 1;
  const pageSize = Number.isFinite(pageSizeValue) && pageSizeValue > 0 ? Math.min(pageSizeValue, 100) : 20;
  return { page, pageSize, query, sectionId, courseId };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function handleAdminQuizzesError(action: "list" | "create", error: unknown): NextResponse {
  if (error instanceof SyntaxError) {
    return NextResponse.json({ detail: "Invalid JSON payload" }, { status: 400 });
  }

  if (error instanceof BackendApiError) {
    logTelemetry(`admin.quizzes.${action}.backend_error`, { status: error.status });
    return NextResponse.json({ detail: error.message }, { status: error.status });
  }

  logTelemetry(`admin.quizzes.${action}.unexpected_error`);
  return NextResponse.json({ detail: "Admin quizzes request failed" }, { status: 500 });
}
