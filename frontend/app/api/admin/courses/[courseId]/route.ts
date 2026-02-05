import { NextRequest, NextResponse } from "next/server";

import { AUTH_ROLES, getSessionFromRequest, hasValidSession } from "@/lib/auth";
import {
  BackendApiError,
  deleteInternalAdminCourse,
  getInternalAdminCourse,
  updateInternalAdminCourse
} from "@/lib/api";
import { logTelemetry } from "@/lib/telemetry";
import type { InternalAdminCourseUpdateRequest } from "@/lib/types";

export async function GET(
  request: NextRequest,
  context: { params: { courseId: string } }
): Promise<NextResponse> {
  const session = getSessionFromRequest(request);
  if (!hasValidSession(session)) {
    return NextResponse.json({ detail: "Unauthorized" }, { status: 401 });
  }
  if (session.role !== AUTH_ROLES.ADMIN) {
    return NextResponse.json({ detail: "Forbidden" }, { status: 403 });
  }

  try {
    const course = await getInternalAdminCourse(context.params.courseId, session.accessToken);
    logTelemetry("admin.courses.get.success", { courseId: context.params.courseId });
    return NextResponse.json(course, { status: 200 });
  } catch (error) {
    return handleAdminCoursesError("get", error);
  }
}

export async function PATCH(
  request: NextRequest,
  context: { params: { courseId: string } }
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
      return NextResponse.json({ detail: "Invalid course payload" }, { status: 422 });
    }

    const course = await updateInternalAdminCourse(context.params.courseId, payload, session.accessToken);
    logTelemetry("admin.courses.update.success", { courseId: context.params.courseId });
    return NextResponse.json(course, { status: 200 });
  } catch (error) {
    return handleAdminCoursesError("update", error);
  }
}

export async function DELETE(
  request: NextRequest,
  context: { params: { courseId: string } }
): Promise<NextResponse> {
  const session = getSessionFromRequest(request);
  if (!hasValidSession(session)) {
    return NextResponse.json({ detail: "Unauthorized" }, { status: 401 });
  }
  if (session.role !== AUTH_ROLES.ADMIN) {
    return NextResponse.json({ detail: "Forbidden" }, { status: 403 });
  }

  try {
    await deleteInternalAdminCourse(context.params.courseId, session.accessToken);
    logTelemetry("admin.courses.delete.success", { courseId: context.params.courseId });
    return new NextResponse(null, { status: 204 });
  } catch (error) {
    return handleAdminCoursesError("delete", error);
  }
}

async function parseUpdatePayload(request: NextRequest): Promise<InternalAdminCourseUpdateRequest | null> {
  const payload = (await request.json()) as {
    title?: unknown;
    description?: unknown;
    is_published?: unknown;
  };

  const update: InternalAdminCourseUpdateRequest = {};

  if (typeof payload.title === "string") {
    const cleanTitle = payload.title.trim();
    if (!cleanTitle) {
      return null;
    }
    update.title = cleanTitle;
  }
  if (typeof payload.description === "string") {
    const cleanDescription = payload.description.trim();
    update.description = cleanDescription.length > 0 ? cleanDescription : null;
  }
  if (payload.description === null) {
    update.description = null;
  }
  if (typeof payload.is_published === "boolean") {
    update.is_published = payload.is_published;
  }

  return Object.keys(update).length > 0 ? update : null;
}

function handleAdminCoursesError(action: "get" | "update" | "delete", error: unknown): NextResponse {
  if (error instanceof SyntaxError) {
    return NextResponse.json({ detail: "Invalid JSON payload" }, { status: 400 });
  }

  if (error instanceof BackendApiError) {
    logTelemetry(`admin.courses.${action}.backend_error`, { status: error.status });
    return NextResponse.json({ detail: error.message }, { status: error.status });
  }

  logTelemetry(`admin.courses.${action}.unexpected_error`);
  return NextResponse.json({ detail: "Admin courses request failed" }, { status: 500 });
}
