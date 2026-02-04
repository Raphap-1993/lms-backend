import { NextRequest, NextResponse } from "next/server";

import { AUTH_ROLES, getSessionFromRequest, hasValidSession } from "@/lib/auth";
import { BackendApiError, deleteInternalAdminSection, updateInternalAdminSection } from "@/lib/api";
import { logTelemetry } from "@/lib/telemetry";
import type { InternalAdminSectionUpdateRequest } from "@/lib/types";

export async function PATCH(
  request: NextRequest,
  context: { params: { sectionId: string } }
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
      return NextResponse.json({ detail: "Invalid section payload" }, { status: 422 });
    }

    const section = await updateInternalAdminSection(context.params.sectionId, payload, session.accessToken);
    logTelemetry("admin.sections.update.success", { sectionId: context.params.sectionId });
    return NextResponse.json(section, { status: 200 });
  } catch (error) {
    return handleAdminSectionsError("update", error);
  }
}

export async function DELETE(
  request: NextRequest,
  context: { params: { sectionId: string } }
): Promise<NextResponse> {
  const session = getSessionFromRequest(request);
  if (!hasValidSession(session)) {
    return NextResponse.json({ detail: "Unauthorized" }, { status: 401 });
  }
  if (session.role !== AUTH_ROLES.ADMIN) {
    return NextResponse.json({ detail: "Forbidden" }, { status: 403 });
  }

  try {
    await deleteInternalAdminSection(context.params.sectionId, session.accessToken);
    logTelemetry("admin.sections.delete.success", { sectionId: context.params.sectionId });
    return new NextResponse(null, { status: 204 });
  } catch (error) {
    return handleAdminSectionsError("delete", error);
  }
}

async function parseUpdatePayload(request: NextRequest): Promise<InternalAdminSectionUpdateRequest | null> {
  const payload = (await request.json()) as {
    title?: unknown;
    order_index?: unknown;
  };

  const update: InternalAdminSectionUpdateRequest = {};

  if (typeof payload.title === "string") {
    const cleanTitle = payload.title.trim();
    if (!cleanTitle) {
      return null;
    }
    update.title = cleanTitle;
  }
  if (typeof payload.order_index === "number" && Number.isInteger(payload.order_index) && payload.order_index > 0) {
    update.order_index = payload.order_index;
  }

  return Object.keys(update).length > 0 ? update : null;
}

function handleAdminSectionsError(action: "update" | "delete", error: unknown): NextResponse {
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
