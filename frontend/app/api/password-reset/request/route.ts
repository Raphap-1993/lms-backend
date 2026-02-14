import { NextRequest, NextResponse } from "next/server";

import { BackendApiError, requestPasswordReset } from "@/lib/api";
import { logTelemetry } from "@/lib/telemetry";

export async function POST(request: NextRequest): Promise<NextResponse> {
  try {
    const payload = (await request.json()) as {
      email?: unknown;
    };

    const email = typeof payload.email === "string" ? payload.email.trim() : "";
    if (!email) {
      return NextResponse.json({ detail: "Invalid password reset payload" }, { status: 422 });
    }

    const result = await requestPasswordReset({ email });
    logTelemetry("auth.password_reset.request.success");
    return NextResponse.json(result, { status: 200 });
  } catch (error) {
    if (error instanceof SyntaxError) {
      return NextResponse.json({ detail: "Invalid JSON payload" }, { status: 400 });
    }

    if (error instanceof BackendApiError) {
      logTelemetry("auth.password_reset.request.backend_error", { status: error.status });
      return NextResponse.json({ detail: error.message }, { status: error.status });
    }

    logTelemetry("auth.password_reset.request.unexpected_error");
    return NextResponse.json({ detail: "Password reset request failed" }, { status: 500 });
  }
}

