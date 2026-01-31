import type { AdminDashboardRead, InstructorDashboardRead } from "@/lib/types";

const API_BASE = process.env.NEXT_PUBLIC_INTERNAL_API_BASE_URL;
const INTERNAL_TOKEN = process.env.INTERNAL_API_TOKEN;

if (!API_BASE) {
  throw new Error("NEXT_PUBLIC_INTERNAL_API_BASE_URL is required for the internal frontend.");
}

async function apiFetch<T>(path: string): Promise<T> {
  const headers: Record<string, string> = {
    "Content-Type": "application/json"
  };

  if (INTERNAL_TOKEN) {
    headers.Authorization = `Bearer ${INTERNAL_TOKEN}`;
  }

  const response = await fetch(`${API_BASE}${path}`, {
    headers,
    cache: "no-store"
  });

  if (!response.ok) {
    throw new Error(`API error ${response.status}`);
  }

  return response.json() as Promise<T>;
}

export function getAdminDashboard(): Promise<AdminDashboardRead> {
  return apiFetch("/internal/admin/dashboard");
}

export function getInstructorDashboard(instructorId: string): Promise<InstructorDashboardRead> {
  return apiFetch(`/internal/instructor/dashboard/${instructorId}`);
}
