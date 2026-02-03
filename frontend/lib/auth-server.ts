import { cookies } from "next/headers";
import { redirect } from "next/navigation";

import { AUTH_COOKIE_NAMES, type AuthRole, getRoleDashboardPath, parseAuthSession } from "@/lib/auth";

export type ServerSession = {
  accessToken: string;
  refreshToken: string | null;
  role: AuthRole;
  userId: string;
  expiresAt: number | null;
};

export function getServerSession(): ServerSession | null {
  const cookieStore = cookies();
  const accessToken = cookieStore.get(AUTH_COOKIE_NAMES.ACCESS_TOKEN)?.value;
  const refreshToken = cookieStore.get(AUTH_COOKIE_NAMES.REFRESH_TOKEN)?.value;

  const session = parseAuthSession(accessToken, refreshToken);
  if (!session || session.isExpired || !session.role || !session.userId) {
    return null;
  }

  return {
    accessToken: session.accessToken,
    refreshToken: session.refreshToken,
    role: session.role,
    userId: session.userId,
    expiresAt: session.expiresAt
  };
}

export function requireServerSession(options?: {
  allowedRoles?: readonly AuthRole[];
  redirectPath?: string;
}): ServerSession {
  const session = getServerSession();
  if (!session) {
    redirect(options?.redirectPath ?? "/login");
  }

  const allowedRoles = options?.allowedRoles;
  if (allowedRoles && !allowedRoles.includes(session.role)) {
    redirect(getRoleDashboardPath(session.role));
  }

  return session;
}
