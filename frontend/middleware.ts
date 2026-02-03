import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";

import {
  canRoleAccessPath,
  getRedirectPathForRole,
  getRoleDashboardPath,
  getSessionFromRequest,
  hasValidSession,
  isProtectedPath,
  isPublicPath
} from "@/lib/auth";
import { logTelemetry } from "@/lib/telemetry";

export function middleware(request: NextRequest): NextResponse {
  const { pathname, search } = request.nextUrl;

  if (pathname === "/") {
    const session = getSessionFromRequest(request);
    if (hasValidSession(session)) {
      logTelemetry("auth.redirect.root_to_dashboard", {
        role: session.role,
        to: getRoleDashboardPath(session.role)
      });
      return redirectTo(getRoleDashboardPath(session.role), request);
    }
    logTelemetry("auth.redirect.root_to_login", { to: "/login" });
    return redirectTo("/login", request);
  }

  const session = getSessionFromRequest(request);

  if (isPublicPath(pathname)) {
    if (pathname === "/login" && hasValidSession(session)) {
      logTelemetry("auth.redirect.login_to_dashboard", {
        role: session.role,
        to: getRoleDashboardPath(session.role)
      });
      return redirectTo(getRoleDashboardPath(session.role), request);
    }
    return NextResponse.next();
  }

  if (!isProtectedPath(pathname)) {
    return NextResponse.next();
  }

  if (!hasValidSession(session)) {
    const loginUrl = new URL("/login", request.url);
    loginUrl.searchParams.set("next", `${pathname}${search}`);
    logTelemetry("auth.redirect.unauthenticated", {
      from: pathname,
      to: loginUrl.pathname
    });
    return NextResponse.redirect(loginUrl);
  }

  if (!canRoleAccessPath(session.role, pathname)) {
    const redirectPath = getRedirectPathForRole(session.role, pathname);
    logTelemetry("auth.redirect.role_mismatch", {
      role: session.role,
      from: pathname,
      to: redirectPath
    });
    return redirectTo(redirectPath, request);
  }

  return NextResponse.next();
}

function redirectTo(pathname: string, request: NextRequest): NextResponse {
  const url = new URL(pathname, request.url);
  return NextResponse.redirect(url);
}

export const config = {
  matcher: ["/((?!api|_next/static|_next/image|favicon.ico).*)"]
};
