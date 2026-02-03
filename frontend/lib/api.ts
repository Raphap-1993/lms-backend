import "server-only";

import { cookies } from "next/headers";

import { AUTH_COOKIE_NAMES } from "@/lib/auth";
import type {
  AdminDashboardRead,
  AuthTokenPairRead,
  CourseCurriculumRead,
  CourseRead,
  DashboardRead,
  LessonPlayerRead,
  LoginRequest,
  LogoutRead,
  NavigationDecisionRead,
  StudentEntryRead,
  UserRead,
  InstructorDashboardRead
} from "@/lib/types";

const API_BASE = process.env.NEXT_PUBLIC_API_BASE_URL;

if (!API_BASE) {
  throw new Error("NEXT_PUBLIC_API_BASE_URL is required. Set it to your backend base URL.");
}

export class BackendApiError extends Error {
  readonly status: number;

  constructor(status: number, message: string) {
    super(message);
    this.status = status;
    this.name = "BackendApiError";
  }
}

type BackendFetchOptions = Omit<RequestInit, "body"> & {
  body?: unknown;
  withAuth?: boolean;
  accessToken?: string | null;
};

async function backendFetch<T>(path: string, options: BackendFetchOptions = {}): Promise<T> {
  const {
    body,
    headers,
    withAuth = true,
    accessToken,
    method,
    ...requestInit
  } = options;

  const tokenFromCookie = withAuth ? cookies().get(AUTH_COOKIE_NAMES.ACCESS_TOKEN)?.value : null;
  const token = accessToken ?? tokenFromCookie;

  const requestHeaders = new Headers(headers ?? {});
  if (!requestHeaders.has("Content-Type")) {
    requestHeaders.set("Content-Type", "application/json");
  }
  if (withAuth && token) {
    requestHeaders.set("Authorization", `Bearer ${token}`);
  }

  const response = await fetch(`${API_BASE}${path}`, {
    ...requestInit,
    method: method ?? (body ? "POST" : "GET"),
    headers: requestHeaders,
    cache: "no-store",
    body: typeof body === "undefined" ? undefined : JSON.stringify(body)
  });

  if (!response.ok) {
    throw new BackendApiError(response.status, await buildErrorMessage(response));
  }

  return response.json() as Promise<T>;
}

async function buildErrorMessage(response: Response): Promise<string> {
  try {
    const payload = await response.json();
    if (payload && typeof payload.detail === "string") {
      return payload.detail;
    }
  } catch {
    // Fall back to a generic message when the payload is not JSON.
  }

  return `API error ${response.status}`;
}

export function loginWithPassword(payload: LoginRequest): Promise<AuthTokenPairRead> {
  return backendFetch<AuthTokenPairRead>("/auth/login", {
    body: payload,
    method: "POST",
    withAuth: false
  });
}

export function refreshWithToken(refreshToken: string): Promise<AuthTokenPairRead> {
  return backendFetch<AuthTokenPairRead>("/auth/refresh", {
    body: { refresh_token: refreshToken },
    method: "POST",
    withAuth: false
  });
}

export function logoutWithToken(refreshToken: string): Promise<LogoutRead> {
  return backendFetch<LogoutRead>("/auth/logout", {
    body: { refresh_token: refreshToken },
    method: "POST",
    withAuth: false
  });
}

export function getStudentEntry(courseId: string): Promise<StudentEntryRead> {
  const encodedCourseId = encodeURIComponent(courseId);
  return backendFetch<StudentEntryRead>(`/student/entry?course_id=${encodedCourseId}`);
}

export function getDashboard(userId: string): Promise<DashboardRead> {
  const encodedUserId = encodeURIComponent(userId);
  return backendFetch<DashboardRead>(`/dashboard/${encodedUserId}`);
}

export function getCourseCurriculum(courseId: string, enrollmentId: string): Promise<CourseCurriculumRead> {
  const encodedCourseId = encodeURIComponent(courseId);
  const encodedEnrollmentId = encodeURIComponent(enrollmentId);
  return backendFetch<CourseCurriculumRead>(`/courses/${encodedCourseId}/curriculum?enrollment_id=${encodedEnrollmentId}`);
}

export function getLessonPlayer(lessonId: string, enrollmentId: string): Promise<LessonPlayerRead> {
  const encodedLessonId = encodeURIComponent(lessonId);
  const encodedEnrollmentId = encodeURIComponent(enrollmentId);
  return backendFetch<LessonPlayerRead>(`/lessons/${encodedLessonId}/player?enrollment_id=${encodedEnrollmentId}`);
}

export function decideNavigation(payload: {
  event: "lesson_completed" | "lesson_exited" | "course_opened" | "dashboard_opened";
  course_id: string;
  lesson_id: string | null;
}): Promise<NavigationDecisionRead> {
  return backendFetch<NavigationDecisionRead>("/navigation/decide", {
    method: "POST",
    body: payload
  });
}

export function getAdminDashboard(): Promise<AdminDashboardRead> {
  return backendFetch<AdminDashboardRead>("/internal/admin/dashboard");
}

export function getInstructorDashboard(instructorId: string): Promise<InstructorDashboardRead> {
  const encodedInstructorId = encodeURIComponent(instructorId);
  return backendFetch<InstructorDashboardRead>(`/internal/instructor/dashboard/${encodedInstructorId}`);
}

export function listUsers(): Promise<UserRead[]> {
  return backendFetch<UserRead[]>("/users");
}

export function listCourses(): Promise<CourseRead[]> {
  return backendFetch<CourseRead[]>("/courses");
}
