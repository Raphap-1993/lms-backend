import { NextRequest, NextResponse } from "next/server";

import { AUTH_ROLES, getSessionFromRequest, hasValidSession } from "@/lib/auth";
import { BackendApiError, createInternalAdminSection, listInternalAdminSections } from "@/lib/api";
import { logTelemetry } from "@/lib/telemetry";
import type { InternalAdminSectionCreateRequest } from "@/lib/types";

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
    const payload = await listInternalAdminSections({
      page: pagination.page,
      pageSize: pagination.pageSize,
      query: pagination.query,
      courseId: pagination.courseId,
      accessToken: session.accessToken
    });
    return NextResponse.json(payload, { status: 200 });
  } catch (error) {
    return handleAdminSectionsError("list", error);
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
      return NextResponse.json({ detail: "Invalid section payload" }, { status: 422 });
    }

    const section = await createInternalAdminSection(payload, session.accessToken);
    logTelemetry("admin.sections.create.success", { courseId: payload.course_id });
    return NextResponse.json(section, { status: 201 });
  } catch (error) {
    return handleAdminSectionsError("create", error);
  }
}

async function parseCreatePayload(request: NextRequest): Promise<InternalAdminSectionCreateRequest | null> {
  const payload = (await request.json()) as {
    course_id?: unknown;
    title?: unknown;
    order_index?: unknown;
  };

  const courseId = typeof payload.course_id === "string" ? payload.course_id.trim() : "";
  const title = typeof payload.title === "string" ? payload.title.trim() : "";
  const hasOrderIndex = typeof payload.order_index !== "undefined" && payload.order_index !== null;
  const orderIndex = hasOrderIndex && typeof payload.order_index === "number" && Number.isInteger(payload.order_index)
    ? payload.order_index
    : null;

  if (!courseId || !title) {
    return null;
  }
  if (hasOrderIndex && (orderIndex === null || orderIndex <= 0)) {
    return null;
  }

  return {
    course_id: courseId,
    title,
    ...(orderIndex !== null ? { order_index: orderIndex } : {})
  };
}

function parseListQuery(request: NextRequest): {
  page: number;
  pageSize: number;
  query: string | null;
  courseId: string | null;
} {
  const pageValue = Number.parseInt(request.nextUrl.searchParams.get("page") ?? "1", 10);
  const pageSizeValue = Number.parseInt(request.nextUrl.searchParams.get("page_size") ?? "20", 10);
  const query = request.nextUrl.searchParams.get("q")?.trim() || null;
  const courseId = request.nextUrl.searchParams.get("course_id")?.trim() || null;

  const page = Number.isFinite(pageValue) && pageValue > 0 ? pageValue : 1;
  const pageSize = Number.isFinite(pageSizeValue) && pageSizeValue > 0 ? Math.min(pageSizeValue, 100) : 20;
  return { page, pageSize, query, courseId };
}

function handleAdminSectionsError(action: "list" | "create", error: unknown): NextResponse {
  if (error instanceof SyntaxError) {
    return NextResponse.json({ detail: "Invalid JSON payload" }, { status: 400 });
  }

  if (error instanceof BackendApiError) {
    logTelemetry(`admin.sections.${action}.backend_error`, { status: error.status });
    return NextResponse.json({ detail: error.message }, { status: error.status });
  }

  logTelemetry(`admin.sections.${action}.unexpected_error`);
  return NextResponse.json({ detail: "Admin sections request failed" }, { status: 500 });
}
