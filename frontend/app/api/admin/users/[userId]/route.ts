import { NextRequest, NextResponse } from "next/server";

import { AUTH_ROLES, getSessionFromRequest, hasValidSession } from "@/lib/auth";
import { BackendApiError, deleteInternalAdminUser, updateInternalAdminUser } from "@/lib/api";
import { logTelemetry } from "@/lib/telemetry";
import type { InternalAdminUserUpdateRequest } from "@/lib/types";

const ALLOWED_ROLES = new Set<string>([AUTH_ROLES.STUDENT, AUTH_ROLES.INSTRUCTOR, AUTH_ROLES.ADMIN]);

export async function PATCH(
  request: NextRequest,
  context: { params: { userId: string } }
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
      return NextResponse.json({ detail: "Invalid user payload" }, { status: 422 });
    }

    const user = await updateInternalAdminUser(context.params.userId, payload, session.accessToken);
    logTelemetry("admin.users.update.success", { userId: context.params.userId });
    return NextResponse.json(user, { status: 200 });
  } catch (error) {
    return handleAdminUsersError("update", error);
  }
}

export async function DELETE(
  request: NextRequest,
  context: { params: { userId: string } }
): Promise<NextResponse> {
  const session = getSessionFromRequest(request);
  if (!hasValidSession(session)) {
    return NextResponse.json({ detail: "Unauthorized" }, { status: 401 });
  }
  if (session.role !== AUTH_ROLES.ADMIN) {
    return NextResponse.json({ detail: "Forbidden" }, { status: 403 });
  }

  try {
    await deleteInternalAdminUser(context.params.userId, session.accessToken);
    logTelemetry("admin.users.delete.success", { userId: context.params.userId });
    return new NextResponse(null, { status: 204 });
  } catch (error) {
    return handleAdminUsersError("delete", error);
  }
}

async function parseUpdatePayload(request: NextRequest): Promise<InternalAdminUserUpdateRequest | null> {
  const payload = (await request.json()) as {
    email?: unknown;
    password?: unknown;
    role?: unknown;
    is_active?: unknown;
  };

  const update: InternalAdminUserUpdateRequest = {};

  if (typeof payload.email === "string" && payload.email.trim()) {
    update.email = payload.email.trim();
  }
  if (typeof payload.password === "string" && payload.password.trim()) {
    update.password = payload.password.trim();
  }
  if (typeof payload.role === "string" && ALLOWED_ROLES.has(payload.role.trim())) {
    update.role = payload.role.trim() as InternalAdminUserUpdateRequest["role"];
  }
  if (typeof payload.is_active === "boolean") {
    update.is_active = payload.is_active;
  }

  return Object.keys(update).length > 0 ? update : null;
}

function handleAdminUsersError(action: "update" | "delete", error: unknown): NextResponse {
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
