import type {
  CourseCurriculumRead,
  DashboardRead,
  LessonPlayerRead,
  NavigationDecisionRead,
  StudentEntryRead
} from "@/lib/types";

const API_BASE = process.env.NEXT_PUBLIC_API_BASE_URL;

if (!API_BASE) {
  throw new Error("NEXT_PUBLIC_API_BASE_URL is required. Set it to your backend base URL.");
}

async function apiFetch<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(`${API_BASE}${path}`, {
    ...init,
    cache: "no-store",
    headers: {
      "Content-Type": "application/json",
      ...(init?.headers ?? {})
    }
  });

  if (!response.ok) {
    throw new Error(`API error ${response.status}`);
  }

  return response.json() as Promise<T>;
}

export function getStudentEntry(courseId: string): Promise<StudentEntryRead> {
  return apiFetch(`/student/entry?course_id=${courseId}`);
}

export function getDashboard(userId: string): Promise<DashboardRead> {
  return apiFetch(`/dashboard/${userId}`);
}

export function getCourseCurriculum(courseId: string, enrollmentId: string): Promise<CourseCurriculumRead> {
  return apiFetch(`/courses/${courseId}/curriculum?enrollment_id=${enrollmentId}`);
}

export function getLessonPlayer(lessonId: string, enrollmentId: string): Promise<LessonPlayerRead> {
  return apiFetch(`/lessons/${lessonId}/player?enrollment_id=${enrollmentId}`);
}

export function decideNavigation(payload: {
  event: "lesson_completed" | "lesson_exited" | "course_opened" | "dashboard_opened";
  course_id: string;
  lesson_id: string | null;
}): Promise<NavigationDecisionRead> {
  return apiFetch(`/navigation/decide`, {
    method: "POST",
    body: JSON.stringify(payload)
  });
}
