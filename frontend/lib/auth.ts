import type { NextRequest } from "next/server";

export const AUTH_ROLES = {
  STUDENT: "student",
  INSTRUCTOR: "instructor",
  ADMIN: "admin"
} as const;

export type AuthRole = (typeof AUTH_ROLES)[keyof typeof AUTH_ROLES];

export const AUTH_COOKIE_NAMES = {
  ACCESS_TOKEN: "lms_access_token",
  REFRESH_TOKEN: "lms_refresh_token"
} as const;

type JwtPayload = {
  sub?: unknown;
  role?: unknown;
  exp?: unknown;
};

export type AuthSession = {
  accessToken: string;
  refreshToken: string | null;
  role: AuthRole | null;
  userId: string | null;
  expiresAt: number | null;
  isExpired: boolean;
};

const PUBLIC_PATHS = new Set(["/login", "/forgot-password"]);

const ROLE_PATH_PREFIXES: Record<AuthRole, readonly string[]> = {
  [AUTH_ROLES.STUDENT]: ["/dashboard", "/courses", "/lessons"],
  [AUTH_ROLES.INSTRUCTOR]: ["/instructor"],
  [AUTH_ROLES.ADMIN]: ["/admin"]
};

export function isAuthRole(value: unknown): value is AuthRole {
  return value === AUTH_ROLES.STUDENT || value === AUTH_ROLES.INSTRUCTOR || value === AUTH_ROLES.ADMIN;
}

export function getRoleDashboardPath(role: AuthRole): string {
  if (role === AUTH_ROLES.INSTRUCTOR) {
    return "/instructor/dashboard";
  }
  if (role === AUTH_ROLES.ADMIN) {
    return "/admin/dashboard";
  }
  return "/dashboard";
}

export function getRoleCoursesPath(role: AuthRole): string {
  if (role === AUTH_ROLES.INSTRUCTOR) {
    return "/instructor/courses";
  }
  if (role === AUTH_ROLES.ADMIN) {
    return "/admin/courses";
  }
  return "/courses";
}

export function canRoleAccessPath(role: AuthRole, pathname: string): boolean {
  return ROLE_PATH_PREFIXES[role].some((prefix) => pathMatchesPrefix(pathname, prefix));
}

export function isPublicPath(pathname: string): boolean {
  return PUBLIC_PATHS.has(pathname);
}

export function isProtectedPath(pathname: string): boolean {
  if (pathname === "/") {
    return true;
  }

  return [
    ...ROLE_PATH_PREFIXES[AUTH_ROLES.STUDENT],
    ...ROLE_PATH_PREFIXES[AUTH_ROLES.INSTRUCTOR],
    ...ROLE_PATH_PREFIXES[AUTH_ROLES.ADMIN]
  ].some((prefix) => pathMatchesPrefix(pathname, prefix));
}

export function getRedirectPathForRole(role: AuthRole, pathname: string): string {
  if (pathMatchesPrefix(pathname, "/courses")) {
    return getRoleCoursesPath(role);
  }

  return getRoleDashboardPath(role);
}

export function getSessionFromRequest(request: NextRequest): AuthSession | null {
  const accessToken = request.cookies.get(AUTH_COOKIE_NAMES.ACCESS_TOKEN)?.value;
  const refreshToken = request.cookies.get(AUTH_COOKIE_NAMES.REFRESH_TOKEN)?.value ?? null;

  return parseAuthSession(accessToken, refreshToken);
}

export function parseAuthSession(
  accessToken: string | null | undefined,
  refreshToken: string | null | undefined
): AuthSession | null {
  if (!accessToken) {
    return null;
  }

  const payload = decodeJwtPayload(accessToken);
  const role = payload && isAuthRole(payload.role) ? payload.role : null;
  const userId = payload && typeof payload.sub === "string" ? payload.sub : null;
  const expiresAt = payload && typeof payload.exp === "number" ? payload.exp : null;
  const isExpired = expiresAt ? expiresAt <= Math.floor(Date.now() / 1000) : false;

  return {
    accessToken,
    refreshToken: refreshToken ?? null,
    role,
    userId,
    expiresAt,
    isExpired
  };
}

export function hasValidSession(
  session: AuthSession | null
): session is AuthSession & { role: AuthRole; userId: string } {
  return Boolean(session && session.role && session.userId && !session.isExpired);
}

export function decodeJwtPayload(token: string): JwtPayload | null {
  const segments = token.split(".");
  if (segments.length !== 3) {
    return null;
  }

  try {
    const payloadJson = decodeBase64Url(segments[1]);
    return JSON.parse(payloadJson) as JwtPayload;
  } catch {
    return null;
  }
}

export function resolvePostLoginPath(role: AuthRole, nextPath?: string | null): string {
  const cleanNextPath = sanitizeNextPath(nextPath);
  if (!cleanNextPath) {
    return getRoleDashboardPath(role);
  }

  if (canRoleAccessPath(role, cleanNextPath)) {
    return cleanNextPath;
  }

  return getRoleDashboardPath(role);
}

function decodeBase64Url(value: string): string {
  const normalized = value.replace(/-/g, "+").replace(/_/g, "/");
  const padding = (4 - (normalized.length % 4)) % 4;
  const padded = `${normalized}${"=".repeat(padding)}`;

  if (typeof atob === "function") {
    return atob(padded);
  }

  const maybeBuffer = (globalThis as { Buffer?: { from: (input: string, encoding: string) => { toString: (encoding: string) => string } } }).Buffer;
  if (maybeBuffer) {
    return maybeBuffer.from(padded, "base64").toString("utf-8");
  }

  throw new Error("No base64 decoder available");
}

function pathMatchesPrefix(pathname: string, prefix: string): boolean {
  return pathname === prefix || pathname.startsWith(`${prefix}/`);
}

function sanitizeNextPath(nextPath?: string | null): string | null {
  if (!nextPath) {
    return null;
  }

  if (!nextPath.startsWith("/") || nextPath.startsWith("//")) {
    return null;
  }

  return nextPath;
}
