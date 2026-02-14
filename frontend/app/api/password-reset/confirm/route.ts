import { NextRequest, NextResponse } from "next/server";

import { BackendApiError, confirmPasswordReset } from "@/lib/api";
import { logTelemetry } from "@/lib/telemetry";

export async function POST(request: NextRequest): Promise<NextResponse> {
  try {
    const payload = (await request.json()) as {
      token?: unknown;
      password?: unknown;
    };

    const token = typeof payload.token === "string" ? payload.token.trim() : "";
    const password = typeof payload.password === "string" ? payload.password : "";

    if (!token || !password.trim()) {
      return NextResponse.json({ detail: "Invalid password reset payload" }, { status: 422 });
    }

    const result = await confirmPasswordReset({ token, password });
    logTelemetry("auth.password_reset.confirm.success");
    return NextResponse.json(result, { status: 200 });
  } catch (error) {
    if (error instanceof SyntaxError) {
      return NextResponse.json({ detail: "Invalid JSON payload" }, { status: 400 });
    }

    if (error instanceof BackendApiError) {
      logTelemetry("auth.password_reset.confirm.backend_error", { status: error.status });
      return NextResponse.json({ detail: error.message }, { status: error.status });
    }

    logTelemetry("auth.password_reset.confirm.unexpected_error");
    return NextResponse.json({ detail: "Password reset request failed" }, { status: 500 });
  }
}

