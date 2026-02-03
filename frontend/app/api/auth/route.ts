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
import type { AuthTokenPairRead } from "@/lib/types";

const REFRESH_COOKIE_MAX_AGE_SECONDS = 30 * 24 * 60 * 60;

type SessionResponse = {
  role: AuthRole;
  userId: string;
  redirectTo: string;
};

export async function POST(request: NextRequest): Promise<NextResponse> {
  try {
    const payload = (await request.json()) as {
      email?: unknown;
      password?: unknown;
      next?: unknown;
    };

    if (typeof payload.email !== "string" || typeof payload.password !== "string") {
      return NextResponse.json({ detail: "Invalid login payload" }, { status: 400 });
    }

    const tokenPair = await loginWithPassword({ email: payload.email, password: payload.password });
    const session = buildSessionResponse(tokenPair, typeof payload.next === "string" ? payload.next : null);

    const response = NextResponse.json(session, { status: 200 });
    writeAuthCookies(response, tokenPair);
    return response;
  } catch (error) {
    return handleAuthError(error);
  }
}

export async function PUT(request: NextRequest): Promise<NextResponse> {
  try {
    const refreshToken = request.cookies.get(AUTH_COOKIE_NAMES.REFRESH_TOKEN)?.value;
    if (!refreshToken) {
      return NextResponse.json({ detail: "Missing refresh token" }, { status: 401 });
    }

    const tokenPair = await refreshWithToken(refreshToken);
    const session = buildSessionResponse(tokenPair);

    const response = NextResponse.json(session, { status: 200 });
    writeAuthCookies(response, tokenPair);
    return response;
  } catch (error) {
    const response = handleAuthError(error);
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
    // Logout is idempotent; clear local cookies even when backend revocation fails.
  }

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

function handleAuthError(error: unknown): NextResponse {
  if (error instanceof BackendApiError) {
    return NextResponse.json({ detail: error.message }, { status: error.status });
  }

  return NextResponse.json({ detail: "Authentication failed" }, { status: 500 });
}
