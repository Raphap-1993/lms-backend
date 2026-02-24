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
  PasswordResetConfirmRead,
  PasswordResetConfirmRequest,
  PasswordResetRequestRead,
  PasswordResetRequestRequest,
  LessonCompleteRequest,
  LessonProgressRead,
  LearningEventAcceptedRead,
  LearningEventCreate,
  NavigationDecisionRead,
  StudentEntryRead,
  UserRead,
  InstructorDashboardRead,
  InternalAdminUserRead,
  InternalAdminUserCreateRequest,
  InternalAdminUserUpdateRequest,
  InternalAdminUsersRead,
  InternalAdminCourseRead,
  InternalAdminCourseCreateRequest,
  InternalAdminCourseInstructorAssignRequest,
  InternalAdminCourseInstructorRead,
  InternalAdminCourseInstructorsRead,
  InternalAdminCourseUpdateRequest,
  InternalAdminCoursesRead,
  InternalAdminEnrollmentRead,
  InternalAdminEnrollmentCreateRequest,
  InternalAdminEnrollmentUpdateRequest,
  InternalAdminEnrollmentsRead,
  InternalAdminSectionRead,
  InternalAdminSectionCreateRequest,
  InternalAdminSectionUpdateRequest,
  InternalAdminSectionsRead,
  InternalAdminLessonRead,
  InternalAdminLessonCreateRequest,
  InternalAdminLessonUpdateRequest,
  InternalAdminLessonsRead,
  InternalAdminLessonType,
  AdminLessonVideoAttachRequest,
  AdminLessonVideoRead,
  InstructorVideoUploadUrlRead,
  InstructorVideoUploadUrlRequest,
  InstructorVideoStatusRead,
  InternalAdminQuizRead,
  InternalAdminQuizCreateRequest,
  InternalAdminQuizUpdateRequest,
  InternalAdminQuizzesRead,
  InternalAdminIntegrationsSettingsRead,
  InternalAdminIntegrationsSettingsUpdateRequest,
  UserUpdateRequest
} from "@/lib/types";

const API_BASE = resolveApiBaseUrl();
const BACKEND_FETCH_TIMEOUT_MS = resolveBackendFetchTimeoutMs();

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

  const controller = new AbortController();
  const timeoutHandle = setTimeout(() => controller.abort(), BACKEND_FETCH_TIMEOUT_MS);
  let response: Response;
  try {
    response = await fetch(`${API_BASE}${path}`, {
      ...requestInit,
      method: method ?? (body ? "POST" : "GET"),
      headers: requestHeaders,
      cache: "no-store",
      signal: controller.signal,
      body: typeof body === "undefined" ? undefined : JSON.stringify(body)
    });
  } catch (error) {
    if (error instanceof Error && error.name === "AbortError") {
      throw new BackendApiError(504, "Backend request timed out");
    }
    throw error;
  } finally {
    clearTimeout(timeoutHandle);
  }

  if (!response.ok) {
    throw new BackendApiError(response.status, await buildErrorMessage(response));
  }

  if (response.status === 204) {
    return undefined as T;
  }

  const contentType = response.headers.get("Content-Type")?.toLowerCase() ?? "";
  if (!contentType.includes("application/json")) {
    return undefined as T;
  }

  return response.json() as Promise<T>;
}

async function buildErrorMessage(response: Response): Promise<string> {
  try {
    const payload = (await response.json()) as {
      detail?: unknown;
      safe_message?: unknown;
      message?: unknown;
    };

    if (typeof payload.detail === "string") {
      return payload.detail;
    }
    if (typeof payload.safe_message === "string") {
      return payload.safe_message;
    }
    if (typeof payload.message === "string") {
      return payload.message;
    }
  } catch {
    // Fall back to a generic message when the payload is not JSON.
  }

  return `API error ${response.status}`;
}

function resolveApiBaseUrl(): string {
  const envCandidates = [
    process.env.API_BASE_URL,
    process.env.NEXT_PUBLIC_API_URL,
    process.env.NEXT_PUBLIC_API_BASE_URL
  ];

  for (const candidate of envCandidates) {
    const value = candidate?.trim();
    if (value) {
      return value.replace(/\/+$/, "");
    }
  }

  throw new Error(
    "Missing backend base URL. Set one of: API_BASE_URL, NEXT_PUBLIC_API_URL, NEXT_PUBLIC_API_BASE_URL."
  );
}

function resolveBackendFetchTimeoutMs(): number {
  const raw = process.env.BACKEND_FETCH_TIMEOUT_MS?.trim();
  const parsed = raw ? Number(raw) : NaN;
  if (Number.isFinite(parsed) && parsed >= 1000) {
    return Math.floor(parsed);
  }
  return 12000;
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

export function confirmPasswordReset(payload: PasswordResetConfirmRequest): Promise<PasswordResetConfirmRead> {
  return backendFetch<PasswordResetConfirmRead>("/auth/password-reset/confirm", {
    body: payload,
    method: "POST",
    withAuth: false
  });
}

export function requestPasswordReset(payload: PasswordResetRequestRequest): Promise<PasswordResetRequestRead> {
  return backendFetch<PasswordResetRequestRead>("/auth/password-reset/request", {
    body: payload,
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

export function completeLessonProgress(
  payload: LessonCompleteRequest,
  accessToken?: string | null
): Promise<LessonProgressRead> {
  return backendFetch<LessonProgressRead>("/progress/complete", {
    method: "POST",
    body: payload,
    accessToken
  });
}

export function captureLearningEvent(
  payload: LearningEventCreate,
  accessToken?: string | null
): Promise<LearningEventAcceptedRead> {
  return backendFetch<LearningEventAcceptedRead>("/learning-events", {
    method: "POST",
    body: payload,
    accessToken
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

export function listInternalAdminUsers(options?: {
  page?: number;
  pageSize?: number;
  query?: string | null;
  accessToken?: string | null;
}): Promise<InternalAdminUsersRead> {
  const page = options?.page;
  const pageSize = options?.pageSize;
  const query = options?.query?.trim();

  const searchParams = new URLSearchParams();
  if (typeof page === "number" && Number.isFinite(page)) {
    searchParams.set("page", String(page));
  }
  if (typeof pageSize === "number" && Number.isFinite(pageSize)) {
    searchParams.set("page_size", String(pageSize));
  }
  if (query) {
    searchParams.set("q", query);
  }

  const queryString = searchParams.toString();
  const path = queryString ? `/internal/admin/users?${queryString}` : "/internal/admin/users";
  return backendFetch<InternalAdminUsersRead>(path, {
    accessToken: options?.accessToken
  });
}

export function createInternalAdminUser(
  payload: InternalAdminUserCreateRequest,
  accessToken?: string | null
): Promise<InternalAdminUserRead> {
  return backendFetch<InternalAdminUserRead>("/internal/admin/users", {
    method: "POST",
    body: payload,
    accessToken
  });
}

export function updateInternalAdminUser(
  userId: string,
  payload: InternalAdminUserUpdateRequest,
  accessToken?: string | null
): Promise<InternalAdminUserRead> {
  const encodedUserId = encodeURIComponent(userId);
  return backendFetch<InternalAdminUserRead>(`/internal/admin/users/${encodedUserId}`, {
    method: "PATCH",
    body: payload,
    accessToken
  });
}

export function deleteInternalAdminUser(userId: string, accessToken?: string | null): Promise<void> {
  const encodedUserId = encodeURIComponent(userId);
  return backendFetch<void>(`/internal/admin/users/${encodedUserId}`, {
    method: "DELETE",
    accessToken
  });
}

export function listInternalAdminCourses(options?: {
  page?: number;
  pageSize?: number;
  query?: string | null;
  accessToken?: string | null;
}): Promise<InternalAdminCoursesRead> {
  const page = options?.page;
  const pageSize = options?.pageSize;
  const query = options?.query?.trim();

  const searchParams = new URLSearchParams();
  if (typeof page === "number" && Number.isFinite(page)) {
    searchParams.set("page", String(page));
  }
  if (typeof pageSize === "number" && Number.isFinite(pageSize)) {
    searchParams.set("page_size", String(pageSize));
  }
  if (query) {
    searchParams.set("q", query);
  }

  const queryString = searchParams.toString();
  const path = queryString ? `/internal/admin/courses?${queryString}` : "/internal/admin/courses";
  return backendFetch<InternalAdminCoursesRead>(path, {
    accessToken: options?.accessToken
  });
}

export function getInternalAdminCourse(courseId: string, accessToken?: string | null): Promise<InternalAdminCourseRead> {
  const encodedCourseId = encodeURIComponent(courseId);
  return backendFetch<InternalAdminCourseRead>(`/internal/admin/courses/${encodedCourseId}`, {
    accessToken
  });
}

export function createInternalAdminCourse(
  payload: InternalAdminCourseCreateRequest,
  accessToken?: string | null
): Promise<InternalAdminCourseRead> {
  return backendFetch<InternalAdminCourseRead>("/internal/admin/courses", {
    method: "POST",
    body: payload,
    accessToken
  });
}

export function updateInternalAdminCourse(
  courseId: string,
  payload: InternalAdminCourseUpdateRequest,
  accessToken?: string | null
): Promise<InternalAdminCourseRead> {
  const encodedCourseId = encodeURIComponent(courseId);
  return backendFetch<InternalAdminCourseRead>(`/internal/admin/courses/${encodedCourseId}`, {
    method: "PATCH",
    body: payload,
    accessToken
  });
}

export function deleteInternalAdminCourse(courseId: string, accessToken?: string | null): Promise<void> {
  const encodedCourseId = encodeURIComponent(courseId);
  return backendFetch<void>(`/internal/admin/courses/${encodedCourseId}`, {
    method: "DELETE",
    accessToken
  });
}

export function listInternalAdminCourseInstructors(
  courseId: string,
  accessToken?: string | null
): Promise<InternalAdminCourseInstructorsRead> {
  const encodedCourseId = encodeURIComponent(courseId);
  return backendFetch<InternalAdminCourseInstructorsRead>(`/internal/admin/courses/${encodedCourseId}/instructors`, {
    accessToken
  });
}

export function assignInternalAdminCourseInstructor(
  courseId: string,
  payload: InternalAdminCourseInstructorAssignRequest,
  accessToken?: string | null
): Promise<InternalAdminCourseInstructorRead> {
  const encodedCourseId = encodeURIComponent(courseId);
  return backendFetch<InternalAdminCourseInstructorRead>(`/internal/admin/courses/${encodedCourseId}/instructors`, {
    method: "POST",
    body: payload,
    accessToken
  });
}

export function removeInternalAdminCourseInstructor(
  courseId: string,
  instructorId: string,
  accessToken?: string | null
): Promise<void> {
  const encodedCourseId = encodeURIComponent(courseId);
  const encodedInstructorId = encodeURIComponent(instructorId);
  return backendFetch<void>(
    `/internal/admin/courses/${encodedCourseId}/instructors/${encodedInstructorId}`,
    {
      method: "DELETE",
      accessToken
    }
  );
}

export function listInternalAdminEnrollments(options?: {
  page?: number;
  pageSize?: number;
  query?: string | null;
  userId?: string | null;
  courseId?: string | null;
  isActive?: boolean | null;
  accessToken?: string | null;
}): Promise<InternalAdminEnrollmentsRead> {
  const page = options?.page;
  const pageSize = options?.pageSize;
  const query = options?.query?.trim();
  const userId = options?.userId?.trim();
  const courseId = options?.courseId?.trim();
  const isActive = options?.isActive;

  const searchParams = new URLSearchParams();
  if (typeof page === "number" && Number.isFinite(page)) {
    searchParams.set("page", String(page));
  }
  if (typeof pageSize === "number" && Number.isFinite(pageSize)) {
    searchParams.set("page_size", String(pageSize));
  }
  if (query) {
    searchParams.set("q", query);
  }
  if (userId) {
    searchParams.set("user_id", userId);
  }
  if (courseId) {
    searchParams.set("course_id", courseId);
  }
  if (typeof isActive === "boolean") {
    searchParams.set("is_active", String(isActive));
  }

  const queryString = searchParams.toString();
  const path = queryString ? `/internal/admin/enrollments?${queryString}` : "/internal/admin/enrollments";
  return backendFetch<InternalAdminEnrollmentsRead>(path, {
    accessToken: options?.accessToken
  });
}

export function createInternalAdminEnrollment(
  payload: InternalAdminEnrollmentCreateRequest,
  accessToken?: string | null
): Promise<InternalAdminEnrollmentRead> {
  return backendFetch<InternalAdminEnrollmentRead>("/internal/admin/enrollments", {
    method: "POST",
    body: payload,
    accessToken
  });
}

export function updateInternalAdminEnrollment(
  enrollmentId: string,
  payload: InternalAdminEnrollmentUpdateRequest,
  accessToken?: string | null
): Promise<InternalAdminEnrollmentRead> {
  const encodedEnrollmentId = encodeURIComponent(enrollmentId);
  return backendFetch<InternalAdminEnrollmentRead>(`/internal/admin/enrollments/${encodedEnrollmentId}`, {
    method: "PATCH",
    body: payload,
    accessToken
  });
}

export function deleteInternalAdminEnrollment(enrollmentId: string, accessToken?: string | null): Promise<void> {
  const encodedEnrollmentId = encodeURIComponent(enrollmentId);
  return backendFetch<void>(`/internal/admin/enrollments/${encodedEnrollmentId}`, {
    method: "DELETE",
    accessToken
  });
}

export function listInternalAdminSections(options?: {
  page?: number;
  pageSize?: number;
  query?: string | null;
  courseId?: string | null;
  accessToken?: string | null;
}): Promise<InternalAdminSectionsRead> {
  const page = options?.page;
  const pageSize = options?.pageSize;
  const query = options?.query?.trim();
  const courseId = options?.courseId?.trim();

  const searchParams = new URLSearchParams();
  if (typeof page === "number" && Number.isFinite(page)) {
    searchParams.set("page", String(page));
  }
  if (typeof pageSize === "number" && Number.isFinite(pageSize)) {
    searchParams.set("page_size", String(pageSize));
  }
  if (query) {
    searchParams.set("q", query);
  }
  if (courseId) {
    searchParams.set("course_id", courseId);
  }

  const queryString = searchParams.toString();
  const path = queryString ? `/internal/admin/sections?${queryString}` : "/internal/admin/sections";
  return backendFetch<InternalAdminSectionsRead>(path, {
    accessToken: options?.accessToken
  });
}

export function createInternalAdminSection(
  payload: InternalAdminSectionCreateRequest,
  accessToken?: string | null
): Promise<InternalAdminSectionRead> {
  return backendFetch<InternalAdminSectionRead>("/internal/admin/sections", {
    method: "POST",
    body: payload,
    accessToken
  });
}

export function updateInternalAdminSection(
  sectionId: string,
  payload: InternalAdminSectionUpdateRequest,
  accessToken?: string | null
): Promise<InternalAdminSectionRead> {
  const encodedSectionId = encodeURIComponent(sectionId);
  return backendFetch<InternalAdminSectionRead>(`/internal/admin/sections/${encodedSectionId}`, {
    method: "PATCH",
    body: payload,
    accessToken
  });
}

export function deleteInternalAdminSection(sectionId: string, accessToken?: string | null): Promise<void> {
  const encodedSectionId = encodeURIComponent(sectionId);
  return backendFetch<void>(`/internal/admin/sections/${encodedSectionId}`, {
    method: "DELETE",
    accessToken
  });
}

export function listInternalAdminLessons(options?: {
  page?: number;
  pageSize?: number;
  query?: string | null;
  sectionId?: string | null;
  courseId?: string | null;
  lessonType?: InternalAdminLessonType | null;
  accessToken?: string | null;
}): Promise<InternalAdminLessonsRead> {
  const page = options?.page;
  const pageSize = options?.pageSize;
  const query = options?.query?.trim();
  const sectionId = options?.sectionId?.trim();
  const courseId = options?.courseId?.trim();
  const lessonType = options?.lessonType?.trim();

  const searchParams = new URLSearchParams();
  if (typeof page === "number" && Number.isFinite(page)) {
    searchParams.set("page", String(page));
  }
  if (typeof pageSize === "number" && Number.isFinite(pageSize)) {
    searchParams.set("page_size", String(pageSize));
  }
  if (query) {
    searchParams.set("q", query);
  }
  if (sectionId) {
    searchParams.set("section_id", sectionId);
  }
  if (courseId) {
    searchParams.set("course_id", courseId);
  }
  if (lessonType) {
    searchParams.set("lesson_type", lessonType);
  }

  const queryString = searchParams.toString();
  const path = queryString ? `/internal/admin/lessons?${queryString}` : "/internal/admin/lessons";
  return backendFetch<InternalAdminLessonsRead>(path, {
    accessToken: options?.accessToken
  });
}

export function createInternalAdminLesson(
  payload: InternalAdminLessonCreateRequest,
  accessToken?: string | null
): Promise<InternalAdminLessonRead> {
  return backendFetch<InternalAdminLessonRead>("/internal/admin/lessons", {
    method: "POST",
    body: payload,
    accessToken
  });
}

export function updateInternalAdminLesson(
  lessonId: string,
  payload: InternalAdminLessonUpdateRequest,
  accessToken?: string | null
): Promise<InternalAdminLessonRead> {
  const encodedLessonId = encodeURIComponent(lessonId);
  return backendFetch<InternalAdminLessonRead>(`/internal/admin/lessons/${encodedLessonId}`, {
    method: "PATCH",
    body: payload,
    accessToken
  });
}

export function deleteInternalAdminLesson(lessonId: string, accessToken?: string | null): Promise<void> {
  const encodedLessonId = encodeURIComponent(lessonId);
  return backendFetch<void>(`/internal/admin/lessons/${encodedLessonId}`, {
    method: "DELETE",
    accessToken
  });
}

export function attachAdminLessonVideo(
  lessonId: string,
  payload: AdminLessonVideoAttachRequest,
  accessToken?: string | null
): Promise<AdminLessonVideoRead> {
  const encodedLessonId = encodeURIComponent(lessonId);
  return backendFetch<AdminLessonVideoRead>(`/admin/lessons/${encodedLessonId}/video`, {
    method: "PUT",
    body: payload,
    accessToken
  });
}

export function createInstructorVideoUploadUrl(
  payload: InstructorVideoUploadUrlRequest,
  accessToken?: string | null
): Promise<InstructorVideoUploadUrlRead> {
  return backendFetch<InstructorVideoUploadUrlRead>("/instructor/videos/upload-url", {
    method: "POST",
    body: payload,
    accessToken
  });
}

export function getInstructorVideoStatus(
  streamId: string,
  options?: {
    provider?: "cloudflare_stream";
    accessToken?: string | null;
  }
): Promise<InstructorVideoStatusRead> {
  const encodedStreamId = encodeURIComponent(streamId);
  const provider = options?.provider ?? "cloudflare_stream";
  const searchParams = new URLSearchParams();
  searchParams.set("provider", provider);
  return backendFetch<InstructorVideoStatusRead>(
    `/instructor/videos/${encodedStreamId}/status?${searchParams.toString()}`,
    {
      accessToken: options?.accessToken
    }
  );
}

export function listInternalAdminQuizzes(options?: {
  page?: number;
  pageSize?: number;
  query?: string | null;
  sectionId?: string | null;
  courseId?: string | null;
  accessToken?: string | null;
}): Promise<InternalAdminQuizzesRead> {
  const page = options?.page;
  const pageSize = options?.pageSize;
  const query = options?.query?.trim();
  const sectionId = options?.sectionId?.trim();
  const courseId = options?.courseId?.trim();

  const searchParams = new URLSearchParams();
  if (typeof page === "number" && Number.isFinite(page)) {
    searchParams.set("page", String(page));
  }
  if (typeof pageSize === "number" && Number.isFinite(pageSize)) {
    searchParams.set("page_size", String(pageSize));
  }
  if (query) {
    searchParams.set("q", query);
  }
  if (sectionId) {
    searchParams.set("section_id", sectionId);
  }
  if (courseId) {
    searchParams.set("course_id", courseId);
  }

  const queryString = searchParams.toString();
  const path = queryString ? `/internal/admin/quizzes?${queryString}` : "/internal/admin/quizzes";
  return backendFetch<InternalAdminQuizzesRead>(path, {
    accessToken: options?.accessToken
  });
}

export function createInternalAdminQuiz(
  payload: InternalAdminQuizCreateRequest,
  accessToken?: string | null
): Promise<InternalAdminQuizRead> {
  return backendFetch<InternalAdminQuizRead>("/internal/admin/quizzes", {
    method: "POST",
    body: payload,
    accessToken
  });
}

export function updateInternalAdminQuiz(
  quizId: string,
  payload: InternalAdminQuizUpdateRequest,
  accessToken?: string | null
): Promise<InternalAdminQuizRead> {
  const encodedQuizId = encodeURIComponent(quizId);
  return backendFetch<InternalAdminQuizRead>(`/internal/admin/quizzes/${encodedQuizId}`, {
    method: "PATCH",
    body: payload,
    accessToken
  });
}

export function deleteInternalAdminQuiz(quizId: string, accessToken?: string | null): Promise<void> {
  const encodedQuizId = encodeURIComponent(quizId);
  return backendFetch<void>(`/internal/admin/quizzes/${encodedQuizId}`, {
    method: "DELETE",
    accessToken
  });
}

export function getInternalAdminIntegrationsSettings(
  accessToken?: string | null
): Promise<InternalAdminIntegrationsSettingsRead> {
  return backendFetch<InternalAdminIntegrationsSettingsRead>("/internal/admin/settings/integrations", {
    accessToken
  });
}

export function updateInternalAdminIntegrationsSettings(
  payload: InternalAdminIntegrationsSettingsUpdateRequest,
  accessToken?: string | null
): Promise<InternalAdminIntegrationsSettingsRead> {
  return backendFetch<InternalAdminIntegrationsSettingsRead>("/internal/admin/settings/integrations", {
    method: "PATCH",
    body: payload,
    accessToken
  });
}

export function getUserById(userId: string, accessToken?: string | null): Promise<UserRead> {
  const encodedUserId = encodeURIComponent(userId);
  return backendFetch<UserRead>(`/users/${encodedUserId}`, {
    accessToken
  });
}

export function updateUserById(
  userId: string,
  payload: UserUpdateRequest,
  accessToken?: string | null
): Promise<UserRead> {
  const encodedUserId = encodeURIComponent(userId);
  return backendFetch<UserRead>(`/users/${encodedUserId}`, {
    method: "PATCH",
    body: payload,
    accessToken
  });
}

export function listCourses(): Promise<CourseRead[]> {
  return backendFetch<CourseRead[]>("/courses");
}
