import { NextRequest, NextResponse } from "next/server";

import { getSessionFromRequest, hasValidSession } from "@/lib/auth";
import { BackendApiError, getUserById, updateUserById } from "@/lib/api";
import { logTelemetry } from "@/lib/telemetry";
import type { UserUpdateRequest } from "@/lib/types";

export async function GET(request: NextRequest): Promise<NextResponse> {
  const session = getSessionFromRequest(request);
  if (!hasValidSession(session)) {
    return NextResponse.json({ detail: "Unauthorized" }, { status: 401 });
  }

  try {
    const user = await getUserById(session.userId, session.accessToken);
    return NextResponse.json(user, { status: 200 });
  } catch (error) {
    return handleProfileError("read", error);
  }
}

export async function PATCH(request: NextRequest): Promise<NextResponse> {
  const session = getSessionFromRequest(request);
  if (!hasValidSession(session)) {
    return NextResponse.json({ detail: "Unauthorized" }, { status: 401 });
  }

  try {
    const payload = await parsePayload(request);
    if (!payload) {
      return NextResponse.json({ detail: "Invalid update payload" }, { status: 422 });
    }

    const user = await updateUserById(session.userId, payload, session.accessToken);
    logTelemetry("profile.update.success", { role: session.role });
    return NextResponse.json(user, { status: 200 });
  } catch (error) {
    return handleProfileError("update", error);
  }
}

async function parsePayload(request: NextRequest): Promise<UserUpdateRequest | null> {
  const payload = (await request.json()) as {
    email?: unknown;
    password?: unknown;
  };

  const email = typeof payload.email === "string" ? payload.email.trim() : "";
  const password = typeof payload.password === "string" ? payload.password.trim() : "";

  if (!email && !password) {
    return null;
  }

  const body: UserUpdateRequest = {};
  if (email) {
    body.email = email;
  }
  if (password) {
    body.password = password;
  }
  return body;
}

function handleProfileError(action: "read" | "update", error: unknown): NextResponse {
  if (error instanceof SyntaxError) {
    return NextResponse.json({ detail: "Invalid JSON payload" }, { status: 400 });
  }

  if (error instanceof BackendApiError) {
    logTelemetry(`profile.${action}.backend_error`, { status: error.status });
    return NextResponse.json({ detail: error.message }, { status: error.status });
  }

  logTelemetry(`profile.${action}.unexpected_error`);
  return NextResponse.json({ detail: "Profile request failed" }, { status: 500 });
}
