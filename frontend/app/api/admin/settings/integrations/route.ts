import { NextRequest, NextResponse } from "next/server";

import { AUTH_ROLES, getSessionFromRequest, hasValidSession } from "@/lib/auth";
import {
  BackendApiError,
  getInternalAdminIntegrationsSettings,
  updateInternalAdminIntegrationsSettings
} from "@/lib/api";
import { logTelemetry } from "@/lib/telemetry";
import type {
  InternalAdminCloudflareSettingsUpdateRequest,
  InternalAdminIntegrationsSettingsUpdateRequest
} from "@/lib/types";

export async function GET(request: NextRequest): Promise<NextResponse> {
  const session = getSessionFromRequest(request);
  if (!hasValidSession(session)) {
    return NextResponse.json({ detail: "Unauthorized" }, { status: 401 });
  }
  if (session.role !== AUTH_ROLES.ADMIN) {
    return NextResponse.json({ detail: "Forbidden" }, { status: 403 });
  }

  try {
    const payload = await getInternalAdminIntegrationsSettings(session.accessToken);
    return NextResponse.json(payload, { status: 200 });
  } catch (error) {
    return handleSettingsError("get", error);
  }
}

export async function PATCH(request: NextRequest): Promise<NextResponse> {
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
      return NextResponse.json({ detail: "No settings to update" }, { status: 422 });
    }

    const updated = await updateInternalAdminIntegrationsSettings(payload, session.accessToken);
    logTelemetry("admin.settings.integrations.update.success");
    return NextResponse.json(updated, { status: 200 });
  } catch (error) {
    return handleSettingsError("update", error);
  }
}

async function parseUpdatePayload(
  request: NextRequest
): Promise<InternalAdminIntegrationsSettingsUpdateRequest | null> {
  const payload = (await request.json()) as {
    cloudflare?: Record<string, unknown> | null;
  };

  const update: InternalAdminIntegrationsSettingsUpdateRequest = {};

  const cloudflare = parseCloudflarePayload(payload.cloudflare);
  if (cloudflare) {
    update.cloudflare = cloudflare;
  }

  return Object.keys(update).length > 0 ? update : null;
}

function parseCloudflarePayload(raw: Record<string, unknown> | null | undefined): InternalAdminCloudflareSettingsUpdateRequest | null {
  if (!raw || typeof raw !== "object") {
    return null;
  }
  const next: InternalAdminCloudflareSettingsUpdateRequest = {};
  let touched = false;

  if ("account_id" in raw) {
    touched = true;
    next.account_id = coerceStringOrNull(raw.account_id);
  }
  if ("stream_api_token" in raw) {
    touched = true;
    next.stream_api_token = coerceStringOrNull(raw.stream_api_token);
  }
  if ("max_duration_seconds" in raw) {
    touched = true;
    next.max_duration_seconds = coerceIntegerOrNull(raw.max_duration_seconds);
  }
  if ("upload_ttl_seconds" in raw) {
    touched = true;
    next.upload_ttl_seconds = coerceIntegerOrNull(raw.upload_ttl_seconds);
  }

  return touched ? next : null;
}

function coerceStringOrNull(value: unknown): string | null {
  if (typeof value !== "string") {
    return null;
  }
  const trimmed = value.trim();
  return trimmed || null;
}

function coerceIntegerOrNull(value: unknown): number | null {
  if (typeof value !== "number" || !Number.isInteger(value)) {
    return null;
  }
  return value;
}

function handleSettingsError(action: "get" | "update", error: unknown): NextResponse {
  if (error instanceof SyntaxError) {
    return NextResponse.json({ detail: "Invalid JSON payload" }, { status: 400 });
  }

  if (error instanceof BackendApiError) {
    logTelemetry(`admin.settings.integrations.${action}.backend_error`, { status: error.status });
    return NextResponse.json({ detail: error.message }, { status: error.status });
  }

  logTelemetry(`admin.settings.integrations.${action}.unexpected_error`);
  return NextResponse.json({ detail: "Admin integration settings request failed" }, { status: 500 });
}
