import { NextRequest, NextResponse } from "next/server";

import { AUTH_ROLES, getSessionFromRequest, hasValidSession } from "@/lib/auth";
import { BackendApiError, createInternalAdminUser, listInternalAdminUsers } from "@/lib/api";
import { logTelemetry } from "@/lib/telemetry";
import type { InternalAdminUserCreateRequest } from "@/lib/types";

const ALLOWED_ROLES = new Set<string>([AUTH_ROLES.STUDENT, AUTH_ROLES.INSTRUCTOR, AUTH_ROLES.ADMIN]);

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
    const payload = await listInternalAdminUsers({
      page: pagination.page,
      pageSize: pagination.pageSize,
      query: pagination.query,
      accessToken: session.accessToken
    });
    return NextResponse.json(payload, { status: 200 });
  } catch (error) {
    return handleAdminUsersError("list", error);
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
      return NextResponse.json({ detail: "Invalid user payload" }, { status: 422 });
    }

    const user = await createInternalAdminUser(payload, session.accessToken);
    logTelemetry("admin.users.create.success", { role: payload.role });
    return NextResponse.json(user, { status: 201 });
  } catch (error) {
    return handleAdminUsersError("create", error);
  }
}

async function parseCreatePayload(request: NextRequest): Promise<InternalAdminUserCreateRequest | null> {
  const payload = (await request.json()) as {
    email?: unknown;
    password?: unknown;
    role?: unknown;
    is_active?: unknown;
  };

  const email = typeof payload.email === "string" ? payload.email.trim() : "";
  const password = typeof payload.password === "string" ? payload.password.trim() : "";
  const role = typeof payload.role === "string" ? payload.role.trim() : "";
  const isActive = typeof payload.is_active === "boolean" ? payload.is_active : true;

  if (!email || !password || !ALLOWED_ROLES.has(role)) {
    return null;
  }

  return {
    email,
    password,
    role: role as InternalAdminUserCreateRequest["role"],
    is_active: isActive
  };
}

function handleAdminUsersError(action: "list" | "create", error: unknown): NextResponse {
  if (error instanceof SyntaxError) {
    return NextResponse.json({ detail: "Invalid JSON payload" }, { status: 400 });
  }

  if (error instanceof BackendApiError) {
    logTelemetry(`admin.users.${action}.backend_error`, { status: error.status });
    return NextResponse.json({ detail: error.message }, { status: error.status });
  }

  logTelemetry(`admin.users.${action}.unexpected_error`);
  return NextResponse.json({ detail: "Admin users request failed" }, { status: 500 });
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
