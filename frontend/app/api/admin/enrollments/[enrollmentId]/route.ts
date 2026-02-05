import { NextRequest, NextResponse } from "next/server";

import { AUTH_ROLES, getSessionFromRequest, hasValidSession } from "@/lib/auth";
import { BackendApiError, deleteInternalAdminEnrollment, updateInternalAdminEnrollment } from "@/lib/api";
import { logTelemetry } from "@/lib/telemetry";
import type { InternalAdminEnrollmentUpdateRequest } from "@/lib/types";

export async function PATCH(
  request: NextRequest,
  context: { params: { enrollmentId: string } }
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
      return NextResponse.json({ detail: "Invalid enrollment payload" }, { status: 422 });
    }

    const enrollment = await updateInternalAdminEnrollment(context.params.enrollmentId, payload, session.accessToken);
    logTelemetry("admin.enrollments.update.success", { enrollmentId: context.params.enrollmentId });
    return NextResponse.json(enrollment, { status: 200 });
  } catch (error) {
    return handleAdminEnrollmentsError("update", error);
  }
}

export async function DELETE(
  request: NextRequest,
  context: { params: { enrollmentId: string } }
): Promise<NextResponse> {
  const session = getSessionFromRequest(request);
  if (!hasValidSession(session)) {
    return NextResponse.json({ detail: "Unauthorized" }, { status: 401 });
  }
  if (session.role !== AUTH_ROLES.ADMIN) {
    return NextResponse.json({ detail: "Forbidden" }, { status: 403 });
  }

  try {
    await deleteInternalAdminEnrollment(context.params.enrollmentId, session.accessToken);
    logTelemetry("admin.enrollments.delete.success", { enrollmentId: context.params.enrollmentId });
    return new NextResponse(null, { status: 204 });
  } catch (error) {
    return handleAdminEnrollmentsError("delete", error);
  }
}

async function parseUpdatePayload(request: NextRequest): Promise<InternalAdminEnrollmentUpdateRequest | null> {
  const payload = (await request.json()) as {
    is_active?: unknown;
  };

  if (typeof payload.is_active !== "boolean") {
    return null;
  }

  return { is_active: payload.is_active };
}

function handleAdminEnrollmentsError(action: "update" | "delete", error: unknown): NextResponse {
  if (error instanceof SyntaxError) {
    return NextResponse.json({ detail: "Invalid JSON payload" }, { status: 400 });
  }

  if (error instanceof BackendApiError) {
    logTelemetry(`admin.enrollments.${action}.backend_error`, { status: error.status });
    return NextResponse.json({ detail: error.message }, { status: error.status });
  }

  logTelemetry(`admin.enrollments.${action}.unexpected_error`);
  return NextResponse.json({ detail: "Admin enrollments request failed" }, { status: 500 });
}

