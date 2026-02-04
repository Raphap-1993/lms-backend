import { NextRequest, NextResponse } from "next/server";

import { AUTH_ROLES, getSessionFromRequest, hasValidSession } from "@/lib/auth";
import { BackendApiError, createInternalAdminCourse, listInternalAdminCourses } from "@/lib/api";
import { logTelemetry } from "@/lib/telemetry";
import type { InternalAdminCourseCreateRequest } from "@/lib/types";

export async function GET(request: NextRequest): Promise<NextResponse> {
  const session = getSessionFromRequest(request);
  if (!hasValidSession(session)) {
    return NextResponse.json({ detail: "Unauthorized" }, { status: 401 });
  }
  if (session.role !== AUTH_ROLES.ADMIN) {
    return NextResponse.json({ detail: "Forbidden" }, { status: 403 });
  }

  try {
    const pagination = parseListQuery(request);
    const payload = await listInternalAdminCourses({
      page: pagination.page,
      pageSize: pagination.pageSize,
      query: pagination.query,
      accessToken: session.accessToken
    });
    return NextResponse.json(payload, { status: 200 });
  } catch (error) {
    return handleAdminCoursesError("list", error);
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
      return NextResponse.json({ detail: "Invalid course payload" }, { status: 422 });
    }

    const course = await createInternalAdminCourse(payload, session.accessToken);
    logTelemetry("admin.courses.create.success", { published: payload.is_published });
    return NextResponse.json(course, { status: 201 });
  } catch (error) {
    return handleAdminCoursesError("create", error);
  }
}

async function parseCreatePayload(request: NextRequest): Promise<InternalAdminCourseCreateRequest | null> {
  const payload = (await request.json()) as {
    title?: unknown;
    description?: unknown;
    is_published?: unknown;
  };

  const title = typeof payload.title === "string" ? payload.title.trim() : "";
  const description =
    typeof payload.description === "string" ? payload.description.trim() : undefined;
  const isPublished = typeof payload.is_published === "boolean" ? payload.is_published : false;

  if (!title) {
    return null;
  }

  return {
    title,
    description: description && description.length > 0 ? description : null,
    is_published: isPublished
  };
}

function parseListQuery(request: NextRequest): {
  page: number;
  pageSize: number;
  query: string | null;
} {
  const pageValue = Number.parseInt(request.nextUrl.searchParams.get("page") ?? "1", 10);
  const pageSizeValue = Number.parseInt(request.nextUrl.searchParams.get("page_size") ?? "20", 10);
  const query = request.nextUrl.searchParams.get("q")?.trim() || null;

  const page = Number.isFinite(pageValue) && pageValue > 0 ? pageValue : 1;
  const pageSize = Number.isFinite(pageSizeValue) && pageSizeValue > 0 ? Math.min(pageSizeValue, 100) : 20;
  return { page, pageSize, query };
}

function handleAdminCoursesError(action: "list" | "create", error: unknown): NextResponse {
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

