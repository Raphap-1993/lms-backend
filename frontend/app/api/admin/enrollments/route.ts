import { NextRequest, NextResponse } from "next/server";

import { AUTH_ROLES, getSessionFromRequest, hasValidSession } from "@/lib/auth";
import { BackendApiError, createInternalAdminEnrollment, listInternalAdminEnrollments } from "@/lib/api";
import { logTelemetry } from "@/lib/telemetry";
import type { InternalAdminEnrollmentCreateRequest } from "@/lib/types";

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
    const payload = await listInternalAdminEnrollments({
      page: filters.page,
      pageSize: filters.pageSize,
      query: filters.query,
      userId: filters.userId,
      courseId: filters.courseId,
      isActive: filters.isActive,
      accessToken: session.accessToken
    });
    return NextResponse.json(payload, { status: 200 });
  } catch (error) {
    return handleAdminEnrollmentsError("list", error);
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
      return NextResponse.json({ detail: "Invalid enrollment payload" }, { status: 422 });
    }

    const enrollment = await createInternalAdminEnrollment(payload, session.accessToken);
    logTelemetry("admin.enrollments.create.success", {
      userId: payload.user_id,
      courseId: payload.course_id
    });
    return NextResponse.json(enrollment, { status: 201 });
  } catch (error) {
    return handleAdminEnrollmentsError("create", error);
  }
}

async function parseCreatePayload(request: NextRequest): Promise<InternalAdminEnrollmentCreateRequest | null> {
  const payload = (await request.json()) as {
    user_id?: unknown;
    course_id?: unknown;
    is_active?: unknown;
  };

  const userId = typeof payload.user_id === "string" ? payload.user_id.trim() : "";
  const courseId = typeof payload.course_id === "string" ? payload.course_id.trim() : "";
  const isActive = typeof payload.is_active === "boolean" ? payload.is_active : true;

  if (!userId || !courseId) {
    return null;
  }

  return {
    user_id: userId,
    course_id: courseId,
    is_active: isActive
  };
}

function parseListQuery(request: NextRequest): {
  page: number;
  pageSize: number;
  query: string | null;
  userId: string | null;
  courseId: string | null;
  isActive: boolean | null;
} {
  const pageValue = Number.parseInt(request.nextUrl.searchParams.get("page") ?? "1", 10);
  const pageSizeValue = Number.parseInt(request.nextUrl.searchParams.get("page_size") ?? "20", 10);
  const query = request.nextUrl.searchParams.get("q")?.trim() || null;
  const userId = request.nextUrl.searchParams.get("user_id")?.trim() || null;
  const courseId = request.nextUrl.searchParams.get("course_id")?.trim() || null;

  const rawIsActive = request.nextUrl.searchParams.get("is_active")?.trim().toLowerCase();
  const isActive =
    rawIsActive === "true" ? true : rawIsActive === "false" ? false : null;

  const page = Number.isFinite(pageValue) && pageValue > 0 ? pageValue : 1;
  const pageSize = Number.isFinite(pageSizeValue) && pageSizeValue > 0 ? Math.min(pageSizeValue, 100) : 20;

  return { page, pageSize, query, userId, courseId, isActive };
}

function handleAdminEnrollmentsError(action: "list" | "create", error: unknown): NextResponse {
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

