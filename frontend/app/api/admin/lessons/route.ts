import { NextRequest, NextResponse } from "next/server";

import { AUTH_ROLES, getSessionFromRequest, hasValidSession } from "@/lib/auth";
import { BackendApiError, createInternalAdminLesson, listInternalAdminLessons } from "@/lib/api";
import { logTelemetry } from "@/lib/telemetry";
import type { InternalAdminLessonCreateRequest, InternalAdminLessonType } from "@/lib/types";

const ALLOWED_LESSON_TYPES: readonly InternalAdminLessonType[] = ["video", "text", "quiz"];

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
    const payload = await listInternalAdminLessons({
      page: filters.page,
      pageSize: filters.pageSize,
      query: filters.query,
      sectionId: filters.sectionId,
      courseId: filters.courseId,
      lessonType: filters.lessonType,
      accessToken: session.accessToken
    });
    return NextResponse.json(payload, { status: 200 });
  } catch (error) {
    return handleAdminLessonsError("list", error);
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
      return NextResponse.json({ detail: "Invalid lesson payload" }, { status: 422 });
    }

    const lesson = await createInternalAdminLesson(payload, session.accessToken);
    logTelemetry("admin.lessons.create.success", {
      sectionId: payload.section_id,
      lessonType: payload.lesson_type
    });
    return NextResponse.json(lesson, { status: 201 });
  } catch (error) {
    return handleAdminLessonsError("create", error);
  }
}

async function parseCreatePayload(request: NextRequest): Promise<InternalAdminLessonCreateRequest | null> {
  const payload = (await request.json()) as {
    section_id?: unknown;
    title?: unknown;
    lesson_type?: unknown;
    content?: unknown;
    order_index?: unknown;
    is_required?: unknown;
  };

  const sectionId = typeof payload.section_id === "string" ? payload.section_id.trim() : "";
  const title = typeof payload.title === "string" ? payload.title.trim() : "";
  const lessonType = typeof payload.lesson_type === "string" ? payload.lesson_type.trim() : "";
  const content = isRecord(payload.content) ? payload.content : null;
  const hasOrderIndex = typeof payload.order_index !== "undefined" && payload.order_index !== null;
  const orderIndex = hasOrderIndex && typeof payload.order_index === "number" && Number.isInteger(payload.order_index)
    ? payload.order_index
    : null;
  const isRequired = typeof payload.is_required === "boolean" ? payload.is_required : true;

  if (
    !sectionId ||
    !title ||
    !isLessonType(lessonType) ||
    !content
  ) {
    return null;
  }
  if (hasOrderIndex && (orderIndex === null || orderIndex <= 0)) {
    return null;
  }

  return {
    section_id: sectionId,
    title,
    lesson_type: lessonType,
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
  lessonType: InternalAdminLessonType | null;
} {
  const pageValue = Number.parseInt(request.nextUrl.searchParams.get("page") ?? "1", 10);
  const pageSizeValue = Number.parseInt(request.nextUrl.searchParams.get("page_size") ?? "20", 10);
  const query = request.nextUrl.searchParams.get("q")?.trim() || null;
  const sectionId = request.nextUrl.searchParams.get("section_id")?.trim() || null;
  const courseId = request.nextUrl.searchParams.get("course_id")?.trim() || null;
  const rawLessonType = request.nextUrl.searchParams.get("lesson_type")?.trim() || null;
  const lessonType = rawLessonType && isLessonType(rawLessonType) ? rawLessonType : null;

  const page = Number.isFinite(pageValue) && pageValue > 0 ? pageValue : 1;
  const pageSize = Number.isFinite(pageSizeValue) && pageSizeValue > 0 ? Math.min(pageSizeValue, 100) : 20;
  return { page, pageSize, query, sectionId, courseId, lessonType };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isLessonType(value: string): value is InternalAdminLessonType {
  return ALLOWED_LESSON_TYPES.includes(value as InternalAdminLessonType);
}

function handleAdminLessonsError(action: "list" | "create", error: unknown): NextResponse {
  if (error instanceof SyntaxError) {
    return NextResponse.json({ detail: "Invalid JSON payload" }, { status: 400 });
  }

  if (error instanceof BackendApiError) {
    logTelemetry(`admin.lessons.${action}.backend_error`, { status: error.status });
    return NextResponse.json({ detail: error.message }, { status: error.status });
  }

  logTelemetry(`admin.lessons.${action}.unexpected_error`);
  return NextResponse.json({ detail: "Admin lessons request failed" }, { status: 500 });
}
