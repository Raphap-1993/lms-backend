import { NextRequest, NextResponse } from "next/server";

import { AUTH_ROLES, getSessionFromRequest, hasValidSession } from "@/lib/auth";
import {
  assignInternalAdminCourseInstructor,
  BackendApiError,
  listInternalAdminCourseInstructors
} from "@/lib/api";
import { logTelemetry } from "@/lib/telemetry";
import type { InternalAdminCourseInstructorAssignRequest } from "@/lib/types";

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
    const payload = await listInternalAdminCourseInstructors(context.params.courseId, session.accessToken);
    logTelemetry("admin.course_instructors.list.success", { courseId: context.params.courseId });
    return NextResponse.json(payload, { status: 200 });
  } catch (error) {
    return handleAdminCourseInstructorsError("list", error);
  }
}

export async function POST(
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
    const payload = await parseAssignPayload(request);
    if (!payload) {
      return NextResponse.json({ detail: "Invalid instructor payload" }, { status: 422 });
    }

    const assignment = await assignInternalAdminCourseInstructor(context.params.courseId, payload, session.accessToken);
    logTelemetry("admin.course_instructors.assign.success", {
      courseId: context.params.courseId,
      instructorId: payload.instructor_id
    });
    return NextResponse.json(assignment, { status: 201 });
  } catch (error) {
    return handleAdminCourseInstructorsError("assign", error);
  }
}

async function parseAssignPayload(request: NextRequest): Promise<InternalAdminCourseInstructorAssignRequest | null> {
  const payload = (await request.json()) as {
    instructor_id?: unknown;
  };

  const instructorId = typeof payload.instructor_id === "string" ? payload.instructor_id.trim() : "";
  if (!instructorId) {
    return null;
  }

  return { instructor_id: instructorId };
}

function handleAdminCourseInstructorsError(action: "list" | "assign", error: unknown): NextResponse {
  if (error instanceof SyntaxError) {
    return NextResponse.json({ detail: "Invalid JSON payload" }, { status: 400 });
  }

  if (error instanceof BackendApiError) {
    logTelemetry(`admin.course_instructors.${action}.backend_error`, { status: error.status });
    return NextResponse.json({ detail: error.message }, { status: error.status });
  }

  logTelemetry(`admin.course_instructors.${action}.unexpected_error`);
  return NextResponse.json({ detail: "Admin course instructors request failed" }, { status: 500 });
}

