import { NextRequest, NextResponse } from "next/server";

import { AUTH_ROLES, getSessionFromRequest, hasValidSession } from "@/lib/auth";
import { BackendApiError, deleteInternalAdminLesson, updateInternalAdminLesson } from "@/lib/api";
import { logTelemetry } from "@/lib/telemetry";
import type { InternalAdminLessonUpdateRequest } from "@/lib/types";

export async function PATCH(
  request: NextRequest,
  context: { params: { lessonId: string } }
): Promise<NextResponse> {
  const session = getSessionFromRequest(request);
  if (!hasValidSession(session)) {
    return NextResponse.json({ detail: "Unauthorized" }, { status: 401 });
  }
  if (session.role !== AUTH_ROLES.ADMIN) {
    return NextResponse.json({ detail: "Forbidden" }, { status: 403 });
  }

  try {
    const payload = await parseUpdatePayload(request);
    if (!payload) {
      return NextResponse.json({ detail: "Invalid lesson payload" }, { status: 422 });
    }

    const lesson = await updateInternalAdminLesson(context.params.lessonId, payload, session.accessToken);
    logTelemetry("admin.lessons.update.success", { lessonId: context.params.lessonId });
    return NextResponse.json(lesson, { status: 200 });
  } catch (error) {
    return handleAdminLessonsError("update", error);
  }
}

export async function DELETE(
  request: NextRequest,
  context: { params: { lessonId: string } }
): Promise<NextResponse> {
  const session = getSessionFromRequest(request);
  if (!hasValidSession(session)) {
    return NextResponse.json({ detail: "Unauthorized" }, { status: 401 });
  }
  if (session.role !== AUTH_ROLES.ADMIN) {
    return NextResponse.json({ detail: "Forbidden" }, { status: 403 });
  }

  try {
    await deleteInternalAdminLesson(context.params.lessonId, session.accessToken);
    logTelemetry("admin.lessons.delete.success", { lessonId: context.params.lessonId });
    return new NextResponse(null, { status: 204 });
  } catch (error) {
    return handleAdminLessonsError("delete", error);
  }
}

async function parseUpdatePayload(request: NextRequest): Promise<InternalAdminLessonUpdateRequest | null> {
  const payload = (await request.json()) as {
    title?: unknown;
    content?: unknown;
    order_index?: unknown;
    is_required?: unknown;
  };

  const update: InternalAdminLessonUpdateRequest = {};

  if (typeof payload.title === "string") {
    const cleanTitle = payload.title.trim();
    if (!cleanTitle) {
      return null;
    }
    update.title = cleanTitle;
  }
  if (isRecord(payload.content)) {
    update.content = payload.content;
  }
  if (typeof payload.order_index === "number" && Number.isInteger(payload.order_index) && payload.order_index > 0) {
    update.order_index = payload.order_index;
  }
  if (typeof payload.is_required === "boolean") {
    update.is_required = payload.is_required;
  }

  return Object.keys(update).length > 0 ? update : null;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function handleAdminLessonsError(action: "update" | "delete", error: unknown): NextResponse {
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
