import { NextRequest, NextResponse } from "next/server";

import {
  AUTH_COOKIE_NAMES,
  type AuthRole,
  decodeJwtPayload,
  isAuthRole,
  resolvePostLoginPath
} from "@/lib/auth";
import {
  BackendApiError,
  loginWithPassword,
  logoutWithToken,
  refreshWithToken
} from "@/lib/api";
import { logTelemetry } from "@/lib/telemetry";
import type { AuthTokenPairRead } from "@/lib/types";

const REFRESH_COOKIE_MAX_AGE_SECONDS = 30 * 24 * 60 * 60;

type SessionResponse = {
  role: AuthRole;
  userId: string;
  redirectTo: string;
};

export async function POST(request: NextRequest): Promise<NextResponse> {
  try {
    const payload = await parseLoginPayload(request);
    if (!payload) {
      logTelemetry("auth.login.invalid_payload");
      return NextResponse.json({ detail: "Invalid login payload" }, { status: 422 });
    }

    const tokenPair = await loginWithPassword({ email: payload.email, password: payload.password });
    ensureTokenPairShape(tokenPair);
    const session = buildSessionResponse(tokenPair, payload.next);
    logTelemetry("auth.login.success", { role: session.role, redirectTo: session.redirectTo });

    const response = NextResponse.json(session, { status: 200 });
    writeAuthCookies(response, tokenPair);
    return response;
  } catch (error) {
    return handleAuthError("login", error);
  }
}

export async function PUT(request: NextRequest): Promise<NextResponse> {
  try {
    const refreshToken = request.cookies.get(AUTH_COOKIE_NAMES.REFRESH_TOKEN)?.value;
    if (!refreshToken) {
      logTelemetry("auth.refresh.missing_cookie");
      return NextResponse.json({ detail: "Missing refresh token" }, { status: 401 });
    }

    const tokenPair = await refreshWithToken(refreshToken);
    ensureTokenPairShape(tokenPair);
    const session = buildSessionResponse(tokenPair);
    logTelemetry("auth.refresh.success", { role: session.role });

    const response = NextResponse.json(session, { status: 200 });
    writeAuthCookies(response, tokenPair);
    return response;
  } catch (error) {
    const response = handleAuthError("refresh", error);
    clearAuthCookies(response);
    return response;
  }
}

export async function DELETE(request: NextRequest): Promise<NextResponse> {
  const refreshToken = request.cookies.get(AUTH_COOKIE_NAMES.REFRESH_TOKEN)?.value;

  try {
    if (refreshToken) {
      await logoutWithToken(refreshToken);
    }
  } catch {
    logTelemetry("auth.logout.backend_error");
    // Logout is idempotent; clear local cookies even when backend revocation fails.
  }

  logTelemetry("auth.logout.success");
  const response = NextResponse.json({ revoked: true }, { status: 200 });
  clearAuthCookies(response);
  return response;
}

function buildSessionResponse(tokens: AuthTokenPairRead, nextPath?: string | null): SessionResponse {
  const claims = decodeJwtPayload(tokens.access_token);
  if (!claims || typeof claims.sub !== "string" || !isAuthRole(claims.role)) {
    throw new BackendApiError(502, "Invalid token claims from backend");
  }

  return {
    role: claims.role,
    userId: claims.sub,
    redirectTo: resolvePostLoginPath(claims.role, nextPath)
  };
}

function writeAuthCookies(response: NextResponse, tokens: AuthTokenPairRead): void {
  const secure = process.env.NODE_ENV === "production";

  response.cookies.set(AUTH_COOKIE_NAMES.ACCESS_TOKEN, tokens.access_token, {
    httpOnly: true,
    sameSite: "lax",
    secure,
    path: "/",
    maxAge: Math.max(tokens.expires_in, 1)
  });

  response.cookies.set(AUTH_COOKIE_NAMES.REFRESH_TOKEN, tokens.refresh_token, {
    httpOnly: true,
    sameSite: "lax",
    secure,
    path: "/",
    maxAge: REFRESH_COOKIE_MAX_AGE_SECONDS
  });
}

function clearAuthCookies(response: NextResponse): void {
  response.cookies.set(AUTH_COOKIE_NAMES.ACCESS_TOKEN, "", {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 0
  });

  response.cookies.set(AUTH_COOKIE_NAMES.REFRESH_TOKEN, "", {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 0
  });
}

function handleAuthError(action: "login" | "refresh", error: unknown): NextResponse {
  if (error instanceof SyntaxError) {
    logTelemetry(`auth.${action}.invalid_json`);
    return NextResponse.json({ detail: "Invalid JSON payload" }, { status: 400 });
  }

  if (error instanceof BackendApiError) {
    logTelemetry(`auth.${action}.backend_error`, { status: error.status });
    return NextResponse.json({ detail: error.message }, { status: error.status });
  }

  logTelemetry(`auth.${action}.unexpected_error`);
  return NextResponse.json({ detail: "Authentication failed" }, { status: 500 });
}

async function parseLoginPayload(request: NextRequest): Promise<{
  email: string;
  password: string;
  next: string | null;
} | null> {
  const payload = (await request.json()) as {
    email?: unknown;
    password?: unknown;
    next?: unknown;
  };

  if (typeof payload.email !== "string" || typeof payload.password !== "string") {
    return null;
  }

  return {
    email: payload.email,
    password: payload.password,
    next: typeof payload.next === "string" ? payload.next : null
  };
}

function ensureTokenPairShape(tokenPair: AuthTokenPairRead): void {
  if (
    typeof tokenPair.access_token !== "string" ||
    typeof tokenPair.refresh_token !== "string" ||
    typeof tokenPair.token_type !== "string" ||
    typeof tokenPair.expires_in !== "number"
  ) {
    throw new BackendApiError(502, "Invalid token response from backend");
  }
}
