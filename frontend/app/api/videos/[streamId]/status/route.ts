import { NextRequest, NextResponse } from "next/server";

import { AUTH_ROLES, getSessionFromRequest, hasValidSession } from "@/lib/auth";
import { BackendApiError, getInstructorVideoStatus } from "@/lib/api";
import { logTelemetry } from "@/lib/telemetry";

export async function GET(
  request: NextRequest,
  context: { params: { streamId: string } }
): Promise<NextResponse> {
  const session = getSessionFromRequest(request);
  if (!hasValidSession(session)) {
    return NextResponse.json({ detail: "Unauthorized" }, { status: 401 });
  }
  if (session.role !== AUTH_ROLES.ADMIN && session.role !== AUTH_ROLES.INSTRUCTOR) {
    return NextResponse.json({ detail: "Forbidden" }, { status: 403 });
  }

  const streamId = context.params.streamId?.trim() ?? "";
  if (!streamId) {
    return NextResponse.json({ detail: "Missing stream id" }, { status: 422 });
  }

  const provider = request.nextUrl.searchParams.get("provider")?.trim() || "cloudflare_stream";
  if (provider !== "cloudflare_stream") {
    return NextResponse.json({ detail: "Invalid provider" }, { status: 422 });
  }

  try {
    const response = await getInstructorVideoStatus(streamId, {
      provider: "cloudflare_stream",
      accessToken: session.accessToken
    });
    logTelemetry("videos.status.success", { role: session.role });
    return NextResponse.json(response, { status: 200 });
  } catch (error) {
    return handleError(error);
  }
}

function handleError(error: unknown): NextResponse {
  if (error instanceof BackendApiError) {
    logTelemetry("videos.status.backend_error", { status: error.status });
    return NextResponse.json({ detail: error.message }, { status: error.status });
  }

  logTelemetry("videos.status.unexpected_error");
  return NextResponse.json({ detail: "Unable to fetch stream status" }, { status: 500 });
}

