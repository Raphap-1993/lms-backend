import { NextRequest, NextResponse } from "next/server";

import { AUTH_ROLES, getSessionFromRequest, hasValidSession } from "@/lib/auth";
import { attachAdminLessonVideo, BackendApiError } from "@/lib/api";
import { logTelemetry } from "@/lib/telemetry";
import type { AdminLessonVideoAttachRequest } from "@/lib/types";

export async function PUT(
  request: NextRequest,
  context: { params: { lessonId: string } }
): Promise<NextResponse> {
  const session = getSessionFromRequest(request);
  if (!hasValidSession(session)) {
    return NextResponse.json({ detail: "Unauthorized" }, { status: 401 });
  }
  if (session.role !== AUTH_ROLES.ADMIN) {
    return NextResponse.json({ detail: "Forbidden" }, { status: 403 });
  }

  try {
    const payload = await parseAttachPayload(request);
    if (!payload) {
      return NextResponse.json({ detail: "Invalid video payload" }, { status: 422 });
    }

    const response = await attachAdminLessonVideo(context.params.lessonId, payload, session.accessToken);
    logTelemetry("admin.lessons.video.attach.success", { lessonId: context.params.lessonId });
    return NextResponse.json(response, { status: 200 });
  } catch (error) {
    return handleError(error);
  }
}

async function parseAttachPayload(request: NextRequest): Promise<AdminLessonVideoAttachRequest | null> {
  const payload = (await request.json()) as {
    provider?: unknown;
    stream_id?: unknown;
    thumbnail_url?: unknown;
    duration_seconds?: unknown;
    allow_resume?: unknown;
  };

  const provider = typeof payload.provider === "string" ? payload.provider.trim() : "";
  const streamId = typeof payload.stream_id === "string" ? payload.stream_id.trim() : "";
  const thumbnailUrl = typeof payload.thumbnail_url === "string" ? payload.thumbnail_url.trim() : "";
  const durationSeconds =
    typeof payload.duration_seconds === "number" && Number.isInteger(payload.duration_seconds)
      ? payload.duration_seconds
      : null;
  const allowResume = typeof payload.allow_resume === "boolean" ? payload.allow_resume : null;

  if (
    provider !== "cloudflare_stream" ||
    !streamId ||
    !thumbnailUrl ||
    durationSeconds === null ||
    durationSeconds <= 0 ||
    allowResume === null
  ) {
    return null;
  }

  return {
    provider: "cloudflare_stream",
    stream_id: streamId,
    thumbnail_url: thumbnailUrl,
    duration_seconds: durationSeconds,
    allow_resume: allowResume
  };
}

function handleError(error: unknown): NextResponse {
  if (error instanceof SyntaxError) {
    return NextResponse.json({ detail: "Invalid JSON payload" }, { status: 400 });
  }

  if (error instanceof BackendApiError) {
    logTelemetry("admin.lessons.video.attach.backend_error", { status: error.status });
    return NextResponse.json({ detail: error.message }, { status: error.status });
  }

  logTelemetry("admin.lessons.video.attach.unexpected_error");
  return NextResponse.json({ detail: "Unable to attach lesson video" }, { status: 500 });
}

