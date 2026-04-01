"use client";

import { FormEvent, useState } from "react";

import {
  AdminActionIconButton,
  AdminCrudHeaderCard,
  AdminCrudListTopBar,
  AdminCrudMeta,
  AdminCrudPager,
  AdminDeleteConfirmPanel,
  AdminRowsPerPage,
  IconChevron,
  IconPencil,
  IconTrash
} from "@/components/admin/AdminCrudLayout";
import { EntityPickerModal } from "@/components/admin/EntityPickerModal";
import {
  buildCoursePickerSubtitle,
  buildEnrollmentRowSubtitle,
  buildUserPickerSubtitle,
  resolveSelectedEntityLabel
} from "@/lib/admin-display";
import type {
  InternalAdminCourseRead,
  InternalAdminCoursesRead,
  InternalAdminEnrollmentCreateRequest,
  InternalAdminEnrollmentRead,
  InternalAdminEnrollmentUpdateRequest,
  InternalAdminEnrollmentsRead,
  InternalAdminUserRead,
  InternalAdminUsersRead
} from "@/lib/types";

const PAGE_SIZE_OPTIONS = [10, 20, 50] as const;

type StatusFilter = "all" | "active" | "inactive";

type AdminEnrollmentsManagerProps = {
  initialData: InternalAdminEnrollmentsRead;
};

type CreateFormState = InternalAdminEnrollmentCreateRequest;

export function AdminEnrollmentsManager({ initialData }: AdminEnrollmentsManagerProps) {
  const [enrollments, setEnrollments] = useState(initialData.enrollments);
  const [page, setPage] = useState(initialData.page);
  const [pageSize, setPageSize] = useState(initialData.page_size);
  const [totalItems, setTotalItems] = useState(initialData.total_items);
  const [totalPages, setTotalPages] = useState(initialData.total_pages);

  const [appliedQuery, setAppliedQuery] = useState(initialData.query ?? "");
  const [queryInput, setQueryInput] = useState(initialData.query ?? "");
  const [appliedUserId, setAppliedUserId] = useState(initialData.user_id ?? "");
  const [userIdInput, setUserIdInput] = useState(initialData.user_id ?? "");
  const [appliedCourseId, setAppliedCourseId] = useState(initialData.course_id ?? "");
  const [courseIdInput, setCourseIdInput] = useState(initialData.course_id ?? "");
  const [appliedStatus, setAppliedStatus] = useState(toStatusFilter(initialData.is_active));
  const [statusInput, setStatusInput] = useState(toStatusFilter(initialData.is_active));
  const [filterUserLabel, setFilterUserLabel] = useState<string | null>(null);
  const [filterCourseLabel, setFilterCourseLabel] = useState<string | null>(null);

  const [isListPending, setIsListPending] = useState(false);
  const [listError, setListError] = useState<string | null>(null);
  const [listSuccess, setListSuccess] = useState<string | null>(null);

  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [createState, setCreateState] = useState<CreateFormState>({
    user_id: "",
    course_id: "",
    is_active: true
  });
  const [selectedUserLabel, setSelectedUserLabel] = useState<string | null>(null);
  const [selectedUserDescription, setSelectedUserDescription] = useState<string | null>(null);
  const [selectedCourseLabel, setSelectedCourseLabel] = useState<string | null>(null);
  const [selectedCourseDescription, setSelectedCourseDescription] = useState<string | null>(null);
  const [isUserPickerOpen, setIsUserPickerOpen] = useState(false);
  const [isCoursePickerOpen, setIsCoursePickerOpen] = useState(false);
  const [isFilterUserPickerOpen, setIsFilterUserPickerOpen] = useState(false);
  const [isFilterCoursePickerOpen, setIsFilterCoursePickerOpen] = useState(false);
  const [createPending, setCreatePending] = useState(false);
  const [createError, setCreateError] = useState<string | null>(null);
  const [createSuccess, setCreateSuccess] = useState<string | null>(null);

  async function loadEnrollments(options?: {
    page?: number;
    pageSize?: number;
    query?: string | null;
    userId?: string | null;
    courseId?: string | null;
    status?: StatusFilter;
  }) {
    const targetPage = options?.page ?? page;
    const targetPageSize = options?.pageSize ?? pageSize;
    const targetQuery = options?.query ?? appliedQuery;
    const targetUserId = options?.userId ?? appliedUserId;
    const targetCourseId = options?.courseId ?? appliedCourseId;
    const targetStatus = options?.status ?? appliedStatus;
    const targetIsActive = toStatusValue(targetStatus);

    setIsListPending(true);
    setListError(null);

    try {
      const response = await fetch(
        buildEnrollmentsUrl(targetPage, targetPageSize, targetQuery, targetUserId, targetCourseId, targetIsActive),
        { method: "GET" }
      );
      const body = (await response.json()) as InternalAdminEnrollmentsRead & { detail?: string };
      if (!response.ok) {
        setListError(body.detail ?? "Unable to load enrollments.");
        return;
      }

      setEnrollments(body.enrollments);
      setPage(body.page);
      setPageSize(body.page_size);
      setTotalItems(body.total_items);
      setTotalPages(body.total_pages);
      setAppliedQuery(body.query ?? "");
      setQueryInput(body.query ?? "");
      setAppliedUserId(body.user_id ?? "");
      setUserIdInput(body.user_id ?? "");
      setAppliedCourseId(body.course_id ?? "");
      setCourseIdInput(body.course_id ?? "");
      setAppliedStatus(toStatusFilter(body.is_active));
      setStatusInput(toStatusFilter(body.is_active));
      if (!body.user_id) {
        setFilterUserLabel(null);
      }
      if (!body.course_id) {
        setFilterCourseLabel(null);
      }
    } catch {
      setListError("Unable to load enrollments right now.");
    } finally {
      setIsListPending(false);
    }
  }

  async function handleCreateEnrollment(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setCreatePending(true);
    setCreateError(null);
    setCreateSuccess(null);
    setListSuccess(null);

    if (!createState.user_id || !createState.course_id) {
      setCreateError("Select both user and course.");
      setCreatePending(false);
      return;
    }

    try {
      const response = await fetch("/api/admin/enrollments", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(createState)
      });

      const body = (await response.json()) as InternalAdminEnrollmentRead & { detail?: string };
      if (!response.ok) {
        setCreateError(body.detail ?? "Unable to create enrollment.");
        return;
      }

      setCreateSuccess("Enrollment created. Access email will be sent automatically.");
      setCreateState({ user_id: "", course_id: "", is_active: true });
      setSelectedUserLabel(null);
      setSelectedUserDescription(null);
      setSelectedCourseLabel(null);
      setSelectedCourseDescription(null);
      setIsCreateOpen(false);

      await loadEnrollments({
        page: appliedQuery || appliedUserId || appliedCourseId || appliedStatus !== "all" ? page : 1,
        pageSize,
        query: appliedQuery || null,
        userId: appliedUserId || null,
        courseId: appliedCourseId || null,
        status: appliedStatus
      });
    } catch {
      setCreateError("Unable to create enrollment right now.");
    } finally {
      setCreatePending(false);
    }
  }

  function handleEnrollmentUpdated(updatedEnrollment: InternalAdminEnrollmentRead) {
    setEnrollments((prev) =>
      prev.map((enrollment) => (enrollment.id === updatedEnrollment.id ? updatedEnrollment : enrollment))
    );
  }

  async function handleEnrollmentDeleted(deletedEnrollment: { id: string; label: string }) {
    const shouldGoPreviousPage = enrollments.length === 1 && page > 1;
    await loadEnrollments({
      page: shouldGoPreviousPage ? page - 1 : page,
      pageSize,
      query: appliedQuery || null,
      userId: appliedUserId || null,
      courseId: appliedCourseId || null,
      status: appliedStatus
    });
    setListSuccess(`Enrollment "${deletedEnrollment.label}" deleted.`);
  }

  async function handleSearchSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setListSuccess(null);
    await loadEnrollments({
      page: 1,
      pageSize,
      query: queryInput.trim() || null,
      userId: userIdInput.trim() || null,
      courseId: courseIdInput.trim() || null,
      status: statusInput
    });
  }

  async function handleClearSearch() {
    if (!appliedQuery && !appliedUserId && !appliedCourseId && appliedStatus === "all") {
      return;
    }

    setFilterUserLabel(null);
    setFilterCourseLabel(null);
    setListSuccess(null);
    await loadEnrollments({
      page: 1,
      pageSize,
      query: null,
      userId: null,
      courseId: null,
      status: "all"
    });
  }

  async function handlePageSizeChange(value: number) {
    setListSuccess(null);
    await loadEnrollments({
      page: 1,
      pageSize: value,
      query: appliedQuery || null,
      userId: appliedUserId || null,
      courseId: appliedCourseId || null,
      status: appliedStatus
    });
  }

  async function goToPage(targetPage: number) {
    setListSuccess(null);
    await loadEnrollments({
      page: targetPage,
      pageSize,
      query: appliedQuery || null,
      userId: appliedUserId || null,
      courseId: appliedCourseId || null,
      status: appliedStatus
    });
  }

  async function loadUserPickerPage(params: {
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

    return {
      items: body.users.map((user: InternalAdminUserRead) => ({
        id: user.id,
        title: user.email,
        subtitle: buildUserPickerSubtitle(user.role, user.is_active)
      })),
      page: body.page,
      totalPages: body.total_pages
    };
  }

  async function loadCoursePickerPage(params: {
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

    const response = await fetch(`/api/admin/courses?${searchParams.toString()}`, { method: "GET" });
    const body = (await response.json()) as InternalAdminCoursesRead & { detail?: string };
    if (!response.ok) {
      throw new Error(body.detail ?? "Unable to load courses.");
    }

    return {
      items: body.courses.map((course: InternalAdminCourseRead) => ({
        id: course.id,
        title: course.title,
        subtitle: buildCoursePickerSubtitle(course.description, course.is_published)
      })),
      page: body.page,
      totalPages: body.total_pages
    };
  }

  return (
    <div className="space-y-4">
      <AdminCrudHeaderCard
        title="Enrollments inbox"
        description="Manage enrollments with paginated filters, activation controls, and clean data operations."
        isCreateOpen={isCreateOpen}
        createLabel="Create enrollment"
        onToggleCreate={() => {
          setIsCreateOpen((prev) => !prev);
          setCreateError(null);
          setCreateSuccess(null);
        }}
      />

      {isCreateOpen && (
        <section className="rounded-2xl border border-white/70 bg-white/85 p-4 shadow-soft backdrop-blur">
          <h3 className="text-lg font-semibold text-ink-900">Create enrollment</h3>
          <form className="mt-3 grid gap-3 md:grid-cols-2" onSubmit={handleCreateEnrollment}>
            <label className="space-y-1">
              <span className="text-xs uppercase tracking-[0.12em] text-ink-500">User</span>
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  value={resolveSelectedEntityLabel(selectedUserLabel, Boolean(createState.user_id), "Selected learner")}
                  readOnly
                  placeholder="Select a learner"
                  className="w-full rounded-xl border border-surface-200 bg-surface-50 px-3 py-2 text-sm text-ink-700 outline-none"
                />
                <button
                  type="button"
                  onClick={() => setIsUserPickerOpen(true)}
                  className="whitespace-nowrap rounded-xl border border-surface-200 bg-white px-3 py-2 text-xs font-medium text-ink-700 transition hover:bg-surface-100"
                >
                  Select
                </button>
              </div>
              <p className="text-xs text-ink-500">{selectedUserDescription ?? "Pick by email from the selector."}</p>
            </label>

            <label className="space-y-1">
              <span className="text-xs uppercase tracking-[0.12em] text-ink-500">Course</span>
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  value={resolveSelectedEntityLabel(selectedCourseLabel, Boolean(createState.course_id), "Selected course")}
                  readOnly
                  placeholder="Select a course"
                  className="w-full rounded-xl border border-surface-200 bg-surface-50 px-3 py-2 text-sm text-ink-700 outline-none"
                />
                <button
                  type="button"
                  onClick={() => setIsCoursePickerOpen(true)}
                  className="whitespace-nowrap rounded-xl border border-surface-200 bg-white px-3 py-2 text-xs font-medium text-ink-700 transition hover:bg-surface-100"
                >
                  Select
                </button>
              </div>
              <p className="text-xs text-ink-500">{selectedCourseDescription ?? "Pick by title from the selector."}</p>
            </label>

            <label className="md:col-span-2 flex items-center gap-2 rounded-xl border border-surface-200 bg-surface-50 px-3 py-2 text-sm text-ink-700">
              <input
                type="checkbox"
                checked={createState.is_active}
                onChange={(event) => setCreateState((prev) => ({ ...prev, is_active: event.target.checked }))}
                className="h-4 w-4 rounded border-surface-300"
              />
              Active enrollment
            </label>

            <div className="md:col-span-2 flex items-center gap-3">
              <button
                type="submit"
                disabled={createPending}
                className="inline-flex items-center rounded-xl bg-aya-gradient px-4 py-2 text-sm font-semibold text-white shadow-float disabled:cursor-not-allowed disabled:opacity-70"
              >
                {createPending ? "Creating..." : "Create enrollment"}
              </button>
              {createError && <p className="text-sm text-rose-700">{createError}</p>}
              {createSuccess && <p className="text-sm text-brand-700">{createSuccess}</p>}
            </div>
          </form>
        </section>
      )}

      <section className="rounded-2xl border border-white/70 bg-white/85 p-4 shadow-soft backdrop-blur">
        <AdminCrudListTopBar
          filters={
            <form
              className="grid w-full gap-2 lg:grid-cols-2 xl:max-w-5xl 2xl:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)_minmax(0,1.1fr)_160px_auto]"
              onSubmit={handleSearchSubmit}
            >
              <input
                type="search"
                value={queryInput}
                onChange={(event) => setQueryInput(event.target.value)}
                placeholder="Search by user email or course title"
                className="w-full rounded-xl border border-surface-200 bg-white px-3 py-2 text-sm text-ink-900 outline-none"
              />
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  value={resolveSelectedEntityLabel(filterUserLabel, Boolean(userIdInput), "Learner selected")}
                  readOnly
                  placeholder="Filter by learner"
                  className="w-full rounded-xl border border-surface-200 bg-white px-3 py-2 text-sm text-ink-900 outline-none"
                />
                <button
                  type="button"
                  onClick={() => setIsFilterUserPickerOpen(true)}
                  className="inline-flex items-center rounded-xl border border-surface-200 bg-white px-3 py-2 text-sm font-medium text-ink-700 transition hover:bg-surface-100"
                >
                  Pick
                </button>
                {userIdInput && (
                  <button
                    type="button"
                    onClick={() => {
                      setUserIdInput("");
                      setFilterUserLabel(null);
                    }}
                    className="inline-flex items-center rounded-xl border border-surface-200 bg-white px-3 py-2 text-sm font-medium text-ink-700 transition hover:bg-surface-100"
                  >
                    Clear
                  </button>
                )}
              </div>
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  value={resolveSelectedEntityLabel(filterCourseLabel, Boolean(courseIdInput), "Course selected")}
                  readOnly
                  placeholder="Filter by course"
                  className="w-full rounded-xl border border-surface-200 bg-white px-3 py-2 text-sm text-ink-900 outline-none"
                />
                <button
                  type="button"
                  onClick={() => setIsFilterCoursePickerOpen(true)}
                  className="inline-flex items-center rounded-xl border border-surface-200 bg-white px-3 py-2 text-sm font-medium text-ink-700 transition hover:bg-surface-100"
                >
                  Pick
                </button>
                {courseIdInput && (
                  <button
                    type="button"
                    onClick={() => {
                      setCourseIdInput("");
                      setFilterCourseLabel(null);
                    }}
                    className="inline-flex items-center rounded-xl border border-surface-200 bg-white px-3 py-2 text-sm font-medium text-ink-700 transition hover:bg-surface-100"
                  >
                    Clear
                  </button>
                )}
              </div>
              <select
                value={statusInput}
                onChange={(event) => setStatusInput(event.target.value as StatusFilter)}
                className="w-full rounded-xl border border-surface-200 bg-white px-3 py-2 text-sm text-ink-900 outline-none"
              >
                <option value="all">All status</option>
                <option value="active">Active</option>
                <option value="inactive">Inactive</option>
              </select>
              <div className="flex items-center gap-2">
                <button
                  type="submit"
                  disabled={isListPending}
                  className="inline-flex items-center rounded-xl border border-surface-200 bg-white px-3 py-2 text-sm font-medium text-ink-700 transition hover:bg-surface-100 disabled:cursor-not-allowed disabled:opacity-70"
                >
                  Search
                </button>
                <button
                  type="button"
                  onClick={handleClearSearch}
                  disabled={isListPending}
                  className="inline-flex items-center rounded-xl border border-surface-200 bg-white px-3 py-2 text-sm font-medium text-ink-700 transition hover:bg-surface-100 disabled:cursor-not-allowed disabled:opacity-70"
                >
                  Clear
                </button>
              </div>
            </form>
          }
          rowsPerPage={
            <AdminRowsPerPage value={pageSize} options={PAGE_SIZE_OPTIONS} onChange={(value) => void handlePageSizeChange(value)} />
          }
        />

        <AdminCrudMeta
          summary={`${totalItems} enrollments total${appliedQuery ? ` - query "${appliedQuery}"` : ""}${
            appliedUserId ? " - learner selected" : ""
          }${appliedCourseId ? " - course selected" : ""}${
            appliedStatus !== "all" ? ` - ${appliedStatus}` : ""
          }`}
          page={page}
          totalPages={totalPages}
        />

        {listSuccess && <p className="mt-2 text-sm text-brand-700">{listSuccess}</p>}
        {listError && <p className="mt-2 text-sm text-rose-700">{listError}</p>}

        <div className="mt-3 space-y-3">
          {enrollments.length === 0 && !isListPending && (
            <p className="rounded-xl border border-surface-200 bg-surface-50 px-3 py-2 text-sm text-ink-500">
              No enrollments found for the current criteria.
            </p>
          )}

          {enrollments.map((enrollment) => (
            <AdminEnrollmentRow
              key={enrollment.id}
              enrollment={enrollment}
              onEnrollmentUpdated={handleEnrollmentUpdated}
              onEnrollmentDeleted={(deletedEnrollment) => void handleEnrollmentDeleted(deletedEnrollment)}
            />
          ))}
        </div>

        <AdminCrudPager
          page={page}
          totalPages={totalPages}
          isPending={isListPending}
          onPrevious={() => void goToPage(page - 1)}
          onNext={() => void goToPage(page + 1)}
        />
      </section>

      <EntityPickerModal
        isOpen={isUserPickerOpen}
        title="Select user"
        searchPlaceholder="Search by email"
        emptyLabel="No users found."
        onClose={() => setIsUserPickerOpen(false)}
        onPick={(item) => {
          setCreateState((prev) => ({ ...prev, user_id: item.id }));
          setSelectedUserLabel(item.title);
          setSelectedUserDescription(item.subtitle ?? null);
          setIsUserPickerOpen(false);
        }}
        fetchPage={loadUserPickerPage}
      />

      <EntityPickerModal
        isOpen={isCoursePickerOpen}
        title="Select course"
        searchPlaceholder="Search by course title"
        emptyLabel="No courses found."
        onClose={() => setIsCoursePickerOpen(false)}
        onPick={(item) => {
          setCreateState((prev) => ({ ...prev, course_id: item.id }));
          setSelectedCourseLabel(item.title);
          setSelectedCourseDescription(item.subtitle ?? null);
          setIsCoursePickerOpen(false);
        }}
        fetchPage={loadCoursePickerPage}
      />

      <EntityPickerModal
        isOpen={isFilterUserPickerOpen}
        title="Filter by user"
        searchPlaceholder="Search by email"
        emptyLabel="No users found."
        onClose={() => setIsFilterUserPickerOpen(false)}
        onPick={(item) => {
          setUserIdInput(item.id);
          setFilterUserLabel(item.title);
          setIsFilterUserPickerOpen(false);
        }}
        fetchPage={loadUserPickerPage}
      />

      <EntityPickerModal
        isOpen={isFilterCoursePickerOpen}
        title="Filter by course"
        searchPlaceholder="Search by course title"
        emptyLabel="No courses found."
        onClose={() => setIsFilterCoursePickerOpen(false)}
        onPick={(item) => {
          setCourseIdInput(item.id);
          setFilterCourseLabel(item.title);
          setIsFilterCoursePickerOpen(false);
        }}
        fetchPage={loadCoursePickerPage}
      />
    </div>
  );
}

type AdminEnrollmentRowProps = {
  enrollment: InternalAdminEnrollmentRead;
  onEnrollmentUpdated: (enrollment: InternalAdminEnrollmentRead) => void;
  onEnrollmentDeleted: (deletedEnrollment: { id: string; label: string }) => Promise<void> | void;
};

function AdminEnrollmentRow({ enrollment, onEnrollmentUpdated, onEnrollmentDeleted }: AdminEnrollmentRowProps) {
  const [isActive, setIsActive] = useState(enrollment.is_active);
  const [isExpanded, setIsExpanded] = useState(false);
  const [isDeleteConfirmOpen, setIsDeleteConfirmOpen] = useState(false);
  const [isPending, setIsPending] = useState(false);
  const [isDeletePending, setIsDeletePending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  async function handleSave(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setIsPending(true);
    setError(null);
    setSuccess(null);

    const payload: InternalAdminEnrollmentUpdateRequest = {};
    if (isActive !== enrollment.is_active) {
      payload.is_active = isActive;
    }
    if (Object.keys(payload).length === 0) {
      setSuccess("No changes to save.");
      setIsPending(false);
      return;
    }

    try {
      const response = await fetch(`/api/admin/enrollments/${enrollment.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload)
      });
      const body = (await response.json()) as InternalAdminEnrollmentRead & { detail?: string };
      if (!response.ok) {
        setError(body.detail ?? "Unable to update enrollment.");
        return;
      }

      onEnrollmentUpdated(body);
      setIsActive(body.is_active);
      setSuccess("Saved.");
    } catch {
      setError("Unable to update enrollment right now.");
    } finally {
      setIsPending(false);
    }
  }

  async function handleDelete() {
    setIsDeletePending(true);
    setError(null);
    setSuccess(null);

    try {
      const response = await fetch(`/api/admin/enrollments/${enrollment.id}`, {
        method: "DELETE"
      });
      if (!response.ok) {
        const body = (await response.json().catch(() => null)) as { detail?: string } | null;
        setError(body?.detail ?? "Unable to delete enrollment.");
        return;
      }

      setIsDeleteConfirmOpen(false);
      await onEnrollmentDeleted({ id: enrollment.id, label: `${userLabel} to ${courseLabel}` });
    } catch {
      setError("Unable to delete enrollment right now.");
    } finally {
      setIsDeletePending(false);
    }
  }

  const userLabel = enrollment.user_email?.trim() || `User ${enrollment.user_id.slice(0, 8)}`;
  const courseLabel = enrollment.course_title?.trim() || `Course ${enrollment.course_id.slice(0, 8)}`;

  return (
    <form className="rounded-xl border border-surface-200 bg-surface-50 p-3" onSubmit={handleSave}>
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="truncate text-sm font-semibold text-ink-900">
            {userLabel} to {courseLabel}
          </p>
          <p className="mt-0.5 text-xs text-ink-500">
            {buildEnrollmentRowSubtitle(isActive, enrollment.enrolled_at)}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <AdminActionIconButton
            title={isExpanded ? "Hide edit" : "Edit enrollment"}
            onClick={() => setIsExpanded((prev) => !prev)}
            disabled={isPending || isDeletePending}
          >
            {isExpanded ? <IconChevron expanded /> : <IconPencil />}
          </AdminActionIconButton>
          <AdminActionIconButton
            title="Delete enrollment"
            tone="danger"
            onClick={() => {
              setIsDeleteConfirmOpen((prev) => !prev);
              setError(null);
              setSuccess(null);
            }}
            disabled={isPending || isDeletePending}
          >
            <IconTrash />
          </AdminActionIconButton>
        </div>
      </div>

      <AdminDeleteConfirmPanel
        isOpen={isDeleteConfirmOpen}
        title="Confirm enrollment deletion"
        description={`Delete enrollment from "${userLabel}" to "${courseLabel}" permanently?`}
        onCancel={() => setIsDeleteConfirmOpen(false)}
        onConfirm={() => void handleDelete()}
        isPending={isDeletePending}
      />

      {isExpanded && (
        <div className="mt-3 grid gap-3 rounded-xl border border-surface-200 bg-white/80 p-3 lg:grid-cols-[minmax(0,1fr)_200px_120px]">
          <div className="space-y-1">
            <p className="text-xs uppercase tracking-[0.1em] text-ink-500">Context</p>
            <p className="truncate text-sm text-ink-900">{userLabel}</p>
            <p className="truncate text-sm text-ink-900">{courseLabel}</p>
            <p className="truncate text-xs text-ink-500">Linked enrollment record</p>
          </div>

          <label className="space-y-1">
            <span className="text-xs uppercase tracking-[0.1em] text-ink-500">Status</span>
            <span className="flex items-center gap-2 rounded-lg border border-surface-200 bg-white px-2.5 py-2 text-sm text-ink-700">
              <input
                type="checkbox"
                checked={isActive}
                onChange={(event) => setIsActive(event.target.checked)}
                className="h-4 w-4 rounded border-surface-300"
              />
              Active
            </span>
          </label>

          <div className="space-y-1">
            <span className="text-xs uppercase tracking-[0.1em] text-ink-500">Actions</span>
            <button
              type="submit"
              disabled={isPending || isDeletePending}
              className="w-full rounded-lg border border-brand-300 bg-brand-100 px-3 py-2 text-sm font-medium text-brand-700 transition hover:bg-brand-50 disabled:cursor-not-allowed disabled:opacity-70"
            >
              {isPending ? "Saving..." : "Save"}
            </button>
          </div>
        </div>
      )}

      {(error || success) && (
        <div className="mt-2">
          {error && <p className="text-xs text-rose-700">{error}</p>}
          {success && <p className="text-xs text-brand-700">{success}</p>}
        </div>
      )}
    </form>
  );
}

function buildEnrollmentsUrl(
  page: number,
  pageSize: number,
  query: string | null,
  userId: string | null,
  courseId: string | null,
  isActive: boolean | null
): string {
  const searchParams = new URLSearchParams();
  searchParams.set("page", String(page));
  searchParams.set("page_size", String(pageSize));
  if (query && query.trim()) {
    searchParams.set("q", query.trim());
  }
  if (userId && userId.trim()) {
    searchParams.set("user_id", userId.trim());
  }
  if (courseId && courseId.trim()) {
    searchParams.set("course_id", courseId.trim());
  }
  if (typeof isActive === "boolean") {
    searchParams.set("is_active", String(isActive));
  }
  return `/api/admin/enrollments?${searchParams.toString()}`;
}

function toStatusFilter(value: boolean | null | undefined): StatusFilter {
  if (value === true) {
    return "active";
  }
  if (value === false) {
    return "inactive";
  }
  return "all";
}

function toStatusValue(value: StatusFilter): boolean | null {
  if (value === "active") {
    return true;
  }
  if (value === "inactive") {
    return false;
  }
  return null;
}
