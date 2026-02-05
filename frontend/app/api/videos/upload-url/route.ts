import { NextRequest, NextResponse } from "next/server";

import { AUTH_ROLES, getSessionFromRequest, hasValidSession } from "@/lib/auth";
import { BackendApiError, createInstructorVideoUploadUrl } from "@/lib/api";
import { logTelemetry } from "@/lib/telemetry";
import type { InstructorVideoUploadUrlRequest } from "@/lib/types";

export async function POST(request: NextRequest): Promise<NextResponse> {
  const session = getSessionFromRequest(request);
  if (!hasValidSession(session)) {
    return NextResponse.json({ detail: "Unauthorized" }, { status: 401 });
  }
  if (session.role !== AUTH_ROLES.ADMIN && session.role !== AUTH_ROLES.INSTRUCTOR) {
    return NextResponse.json({ detail: "Forbidden" }, { status: 403 });
  }

  try {
    const payload = await parsePayload(request);
    if (!payload) {
      return NextResponse.json({ detail: "Invalid upload payload" }, { status: 422 });
    }

    const response = await createInstructorVideoUploadUrl(payload, session.accessToken);
    logTelemetry("videos.upload_url.success", { role: session.role });
    return NextResponse.json(response, { status: 201 });
  } catch (error) {
    return handleError(error);
  }
}

async function parsePayload(request: NextRequest): Promise<InstructorVideoUploadUrlRequest | null> {
  const payload = (await request.json()) as { provider?: unknown };
  const provider = typeof payload.provider === "string" ? payload.provider.trim() : "";
  if (provider !== "cloudflare_stream") {
    return null;
  }
  return { provider: "cloudflare_stream" };
}

function handleError(error: unknown): NextResponse {
  if (error instanceof SyntaxError) {
    return NextResponse.json({ detail: "Invalid JSON payload" }, { status: 400 });
  }

  if (error instanceof BackendApiError) {
    logTelemetry("videos.upload_url.backend_error", { status: error.status });
    return NextResponse.json({ detail: error.message }, { status: error.status });
  }

  logTelemetry("videos.upload_url.unexpected_error");
  return NextResponse.json({ detail: "Unable to generate upload URL" }, { status: 500 });
}

