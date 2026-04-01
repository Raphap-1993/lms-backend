"use client";

import { useEffect, useState } from "react";

import { EntityPickerModal } from "@/components/admin/EntityPickerModal";
import { buildUserPickerSubtitle } from "@/lib/admin-display";
import { AUTH_ROLES } from "@/lib/auth";
import type {
  InternalAdminCourseInstructorsRead,
  InternalAdminUserRead,
  InternalAdminUsersRead
} from "@/lib/types";

type CourseInstructorsModalProps = {
  isOpen: boolean;
  courseId: string;
  courseTitle: string;
  onClose: () => void;
};

export function CourseInstructorsModal({ isOpen, courseId, courseTitle, onClose }: CourseInstructorsModalProps) {
  const [instructors, setInstructors] = useState<InternalAdminCourseInstructorsRead["instructors"]>([]);
  const [isPending, setIsPending] = useState(false);
  const [actionPendingId, setActionPendingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [isPickerOpen, setIsPickerOpen] = useState(false);

  useEffect(() => {
    if (!isOpen) {
      return;
    }
    void loadAssignments();
  }, [isOpen, courseId]);

  async function loadAssignments() {
    if (!isOpen) {
      return;
    }

    setIsPending(true);
    setError(null);
    setSuccess(null);

    try {
      const response = await fetch(`/api/admin/courses/${courseId}/instructors`, { method: "GET" });
      const body = (await response.json()) as InternalAdminCourseInstructorsRead & { detail?: string };
      if (!response.ok) {
        setError(body.detail ?? "Unable to load instructors.");
        return;
      }
      setInstructors(body.instructors);
    } catch {
      setError("Unable to load instructors right now.");
    } finally {
      setIsPending(false);
    }
  }

  async function handleAssign(instructorId: string) {
    setIsPending(true);
    setError(null);
    setSuccess(null);

    try {
      const response = await fetch(`/api/admin/courses/${courseId}/instructors`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ instructor_id: instructorId })
      });
      const body = (await response.json()) as { detail?: string };
      if (!response.ok) {
        setError(body.detail ?? "Unable to assign instructor.");
        return;
      }
      setSuccess("Instructor assigned.");
      await loadAssignments();
    } catch {
      setError("Unable to assign instructor right now.");
    } finally {
      setIsPending(false);
      setIsPickerOpen(false);
    }
  }

  async function handleRemove(instructorId: string) {
    setActionPendingId(instructorId);
    setError(null);
    setSuccess(null);

    try {
      const response = await fetch(`/api/admin/courses/${courseId}/instructors/${instructorId}`, {
        method: "DELETE"
      });
      if (!response.ok) {
        const body = (await response.json().catch(() => null)) as { detail?: string } | null;
        setError(body?.detail ?? "Unable to remove instructor.");
        return;
      }
      setSuccess("Instructor removed.");
      await loadAssignments();
    } catch {
      setError("Unable to remove instructor right now.");
    } finally {
      setActionPendingId(null);
    }
  }

  async function loadInstructorPickerPage(params: {
    page: number;
    pageSize: number;
    query: string | null;
  }): Promise<{ items: { id: string; title: string; subtitle?: string }[]; page: number; totalPages: number }> {
    const searchParams = new URLSearchParams();
    searchParams.set("page", String(params.page));
    searchParams.set("page_size", String(params.pageSize));
    if (params.query?.trim()) {
      searchParams.set("q", params.query.trim());
    }

    const response = await fetch(`/api/admin/users?${searchParams.toString()}`, { method: "GET" });
    const body = (await response.json()) as InternalAdminUsersRead & { detail?: string };
    if (!response.ok) {
      throw new Error(body.detail ?? "Unable to load users.");
    }

    const instructorUsers = body.users.filter((user: InternalAdminUserRead) => user.role === AUTH_ROLES.INSTRUCTOR && user.is_active);

    return {
      items: instructorUsers.map((user: InternalAdminUserRead) => ({
        id: user.id,
        title: user.email,
        subtitle: buildUserPickerSubtitle(user.role, user.is_active)
      })),
      page: body.page,
      totalPages: body.total_pages
    };
  }

  if (!isOpen) {
    return null;
  }

  return (
    <div className="fixed inset-0 z-[70] flex items-center justify-center bg-ink-900/35 px-3 py-4 sm:px-4 sm:py-6">
      <div className="max-h-[88vh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-white/70 bg-white p-4 shadow-soft">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-xs uppercase tracking-[0.12em] text-ink-500">Course staff</p>
            <h3 className="text-lg font-semibold text-ink-900">Instructors - {courseTitle}</h3>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setIsPickerOpen(true)}
              disabled={isPending}
              className="inline-flex items-center rounded-xl bg-aya-gradient px-3 py-2 text-sm font-semibold text-white shadow-float disabled:cursor-not-allowed disabled:opacity-60"
            >
              Assign instructor
            </button>
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-surface-200 bg-white px-3 py-2 text-sm font-medium text-ink-700 transition hover:bg-surface-100"
            >
              Close
            </button>
          </div>
        </div>

        {error && <p className="mt-3 text-sm text-rose-700">{error}</p>}
        {success && <p className="mt-3 text-sm text-brand-700">{success}</p>}

        <div className="mt-3 space-y-2">
          {instructors.length === 0 && !isPending && (
            <p className="rounded-xl border border-surface-200 bg-surface-50 px-3 py-2 text-sm text-ink-500">
              No instructors assigned yet.
            </p>
          )}

          {instructors.map((assignment) => (
            <div
              key={assignment.id}
              className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-surface-200 bg-surface-50 px-3 py-2"
            >
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold text-ink-900">{assignment.instructor_email}</p>
                <p className="mt-0.5 text-xs text-ink-500">Assigned {new Date(assignment.assigned_at).toLocaleString()}</p>
              </div>
              <button
                type="button"
                onClick={() => void handleRemove(assignment.instructor_id)}
                disabled={Boolean(actionPendingId) || isPending}
                className="inline-flex items-center rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-sm font-semibold text-rose-700 transition hover:bg-rose-100 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {actionPendingId === assignment.instructor_id ? "Removing..." : "Remove"}
              </button>
            </div>
          ))}
        </div>

        {isPending && (
          <p className="mt-3 text-sm text-ink-500">Loading...</p>
        )}
      </div>

      <EntityPickerModal
        isOpen={isPickerOpen}
        title="Select instructor"
        searchPlaceholder="Search by email"
        emptyLabel="No instructors found."
        onClose={() => setIsPickerOpen(false)}
        onPick={(item) => void handleAssign(item.id)}
        fetchPage={loadInstructorPickerPage}
      />
    </div>
  );
}
