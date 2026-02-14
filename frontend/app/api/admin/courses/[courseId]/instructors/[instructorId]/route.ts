import { NextRequest, NextResponse } from "next/server";

import { AUTH_ROLES, getSessionFromRequest, hasValidSession } from "@/lib/auth";
import { BackendApiError, removeInternalAdminCourseInstructor } from "@/lib/api";
import { logTelemetry } from "@/lib/telemetry";

export async function DELETE(
  request: NextRequest,
  context: { params: { courseId: string; instructorId: string } }
): Promise<NextResponse> {
  const session = getSessionFromRequest(request);
  if (!hasValidSession(session)) {
    return NextResponse.json({ detail: "Unauthorized" }, { status: 401 });
  }
  if (session.role !== AUTH_ROLES.ADMIN) {
    return NextResponse.json({ detail: "Forbidden" }, { status: 403 });
  }

  try {
    await removeInternalAdminCourseInstructor(context.params.courseId, context.params.instructorId, session.accessToken);
    logTelemetry("admin.course_instructors.remove.success", {
      courseId: context.params.courseId,
      instructorId: context.params.instructorId
    });
    return new NextResponse(null, { status: 204 });
  } catch (error) {
    return handleAdminCourseInstructorsError("remove", error);
  }
}

function handleAdminCourseInstructorsError(action: "remove", error: unknown): NextResponse {
  if (error instanceof BackendApiError) {
    logTelemetry(`admin.course_instructors.${action}.backend_error`, { status: error.status });
    return NextResponse.json({ detail: error.message }, { status: error.status });
  }

  logTelemetry(`admin.course_instructors.${action}.unexpected_error`);
  return NextResponse.json({ detail: "Admin course instructors request failed" }, { status: 500 });
}

