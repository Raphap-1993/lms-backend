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

export function middleware(request: NextRequest): NextResponse {
  const { pathname, search } = request.nextUrl;

  if (pathname === "/") {
    const session = getSessionFromRequest(request);
    if (hasValidSession(session)) {
      return redirectTo(getRoleDashboardPath(session.role), request);
    }
    return redirectTo("/login", request);
  }

  const session = getSessionFromRequest(request);

  if (isPublicPath(pathname)) {
    if (pathname === "/login" && hasValidSession(session)) {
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
    return NextResponse.redirect(loginUrl);
  }

  if (!canRoleAccessPath(session.role, pathname)) {
    return redirectTo(getRedirectPathForRole(session.role, pathname), request);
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
