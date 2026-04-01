"use client";

import { FormEvent, useState } from "react";

import {
  AdminActionIconLink,
  AdminActionIconButton,
  AdminCrudHeaderCard,
  AdminCrudListTopBar,
  AdminCrudMeta,
  AdminCrudPager,
  AdminDeleteConfirmPanel,
  AdminRowsPerPage,
  IconBookOpen,
  IconUsers,
  IconChevron,
  IconPencil,
  IconTrash
} from "@/components/admin/AdminCrudLayout";
import { CourseInstructorsModal } from "@/components/admin/CourseInstructorsModal";
import type {
  InternalAdminCourseCreateRequest,
  InternalAdminCourseRead,
  InternalAdminCoursesRead,
  InternalAdminCourseUpdateRequest
} from "@/lib/types";

const PAGE_SIZE_OPTIONS = [10, 20, 50] as const;

type AdminCoursesManagerProps = {
  initialData: InternalAdminCoursesRead;
};

type CreateFormState = InternalAdminCourseCreateRequest;

export function AdminCoursesManager({ initialData }: AdminCoursesManagerProps) {
  const [courses, setCourses] = useState(initialData.courses);
  const [page, setPage] = useState(initialData.page);
  const [pageSize, setPageSize] = useState(initialData.page_size);
  const [totalItems, setTotalItems] = useState(initialData.total_items);
  const [totalPages, setTotalPages] = useState(initialData.total_pages);
  const [appliedQuery, setAppliedQuery] = useState(initialData.query ?? "");
  const [queryInput, setQueryInput] = useState(initialData.query ?? "");

  const [isListPending, setIsListPending] = useState(false);
  const [listError, setListError] = useState<string | null>(null);
  const [listSuccess, setListSuccess] = useState<string | null>(null);

  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [createState, setCreateState] = useState<CreateFormState>({
    title: "",
    description: "",
    is_published: false
  });
  const [createPending, setCreatePending] = useState(false);
  const [createError, setCreateError] = useState<string | null>(null);
  const [createSuccess, setCreateSuccess] = useState<string | null>(null);

  async function loadCourses(options?: {
    page?: number;
    pageSize?: number;
    query?: string | null;
  }) {
    const targetPage = options?.page ?? page;
    const targetPageSize = options?.pageSize ?? pageSize;
    const targetQuery = options?.query ?? appliedQuery;

    setIsListPending(true);
    setListError(null);

    try {
      const response = await fetch(buildCoursesUrl(targetPage, targetPageSize, targetQuery), {
        method: "GET"
      });
      const body = (await response.json()) as InternalAdminCoursesRead & { detail?: string };
      if (!response.ok) {
        setListError(body.detail ?? "Unable to load courses.");
        return;
      }

      setCourses(body.courses);
      setPage(body.page);
      setPageSize(body.page_size);
      setTotalItems(body.total_items);
      setTotalPages(body.total_pages);
      setAppliedQuery(body.query ?? "");
      setQueryInput(body.query ?? "");
    } catch {
      setListError("Unable to load courses right now.");
    } finally {
      setIsListPending(false);
    }
  }

  async function handleCreateCourse(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setCreatePending(true);
    setCreateError(null);
    setCreateSuccess(null);
    setListSuccess(null);

    try {
      const response = await fetch("/api/admin/courses", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(createState)
      });

      const body = (await response.json()) as InternalAdminCourseRead & { detail?: string };
      if (!response.ok) {
        setCreateError(body.detail ?? "Unable to create course.");
        return;
      }

      setCreateSuccess("Course created.");
      setCreateState({
        title: "",
        description: "",
        is_published: false
      });
      setIsCreateOpen(false);

      await loadCourses({
        page: appliedQuery ? page : 1,
        pageSize,
        query: appliedQuery || null
      });
    } catch {
      setCreateError("Unable to create course right now.");
    } finally {
      setCreatePending(false);
    }
  }

  function handleCourseUpdated(updatedCourse: InternalAdminCourseRead) {
    setCourses((prev) => prev.map((course) => (course.id === updatedCourse.id ? updatedCourse : course)));
  }

  async function handleCourseDeleted(deletedCourse: { id: string; title: string }) {
    const shouldGoPreviousPage = courses.length === 1 && page > 1;
    await loadCourses({
      page: shouldGoPreviousPage ? page - 1 : page,
      pageSize,
      query: appliedQuery || null
    });
    setListSuccess(`Course "${deletedCourse.title}" deleted.`);
  }

  async function handleSearchSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setListSuccess(null);
    await loadCourses({
      page: 1,
      pageSize,
      query: queryInput.trim() || null
    });
  }

  async function handleClearSearch() {
    if (!appliedQuery && !queryInput) {
      return;
    }

    setListSuccess(null);
    await loadCourses({
      page: 1,
      pageSize,
      query: null
    });
  }

  async function handlePageSizeChange(value: number) {
    setListSuccess(null);
    await loadCourses({
      page: 1,
      pageSize: value,
      query: appliedQuery || null
    });
  }

  async function goToPage(targetPage: number) {
    setListSuccess(null);
    await loadCourses({
      page: targetPage,
      pageSize,
      query: appliedQuery || null
    });
  }

  return (
    <div className="space-y-4">
      <AdminCrudHeaderCard
        title="Courses inbox"
        description="Paginated catalog with publish controls and content metadata."
        isCreateOpen={isCreateOpen}
        createLabel="Create new course"
        onToggleCreate={() => {
          setIsCreateOpen((prev) => !prev);
          setCreateError(null);
          setCreateSuccess(null);
        }}
      />

      {isCreateOpen && (
        <section className="rounded-2xl border border-white/70 bg-white/85 p-4 shadow-soft backdrop-blur">
          <h3 className="text-lg font-semibold text-ink-900">Create course</h3>
          <form className="mt-3 grid gap-3 md:grid-cols-2" onSubmit={handleCreateCourse}>
            <label className="space-y-1 lg:col-span-2">
              <span className="text-xs uppercase tracking-[0.12em] text-ink-500">Title</span>
              <input
                type="text"
                value={createState.title}
                onChange={(event) => setCreateState((prev) => ({ ...prev, title: event.target.value }))}
                className="w-full rounded-xl border border-surface-200 bg-white px-3 py-2 text-sm text-ink-900 outline-none"
                required
              />
            </label>

            <label className="space-y-1 lg:col-span-2">
              <span className="text-xs uppercase tracking-[0.12em] text-ink-500">Description</span>
              <textarea
                value={createState.description ?? ""}
                onChange={(event) => setCreateState((prev) => ({ ...prev, description: event.target.value }))}
                className="min-h-24 w-full rounded-xl border border-surface-200 bg-white px-3 py-2 text-sm text-ink-900 outline-none"
              />
            </label>

            <label className="flex items-center gap-2 rounded-xl border border-surface-200 bg-surface-50 px-3 py-2 text-sm text-ink-700">
              <input
                type="checkbox"
                checked={createState.is_published}
                onChange={(event) => setCreateState((prev) => ({ ...prev, is_published: event.target.checked }))}
                className="h-4 w-4 rounded border-surface-300"
              />
              Publish immediately
            </label>

            <div className="lg:col-span-2 flex items-center gap-3">
              <button
                type="submit"
                disabled={createPending}
                className="inline-flex items-center rounded-xl bg-aya-gradient px-4 py-2 text-sm font-semibold text-white shadow-float disabled:cursor-not-allowed disabled:opacity-70"
              >
                {createPending ? "Creating..." : "Create course"}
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
            <form className="flex w-full flex-col gap-2 sm:flex-row sm:items-center lg:max-w-xl" onSubmit={handleSearchSubmit}>
              <input
                type="search"
                value={queryInput}
                onChange={(event) => setQueryInput(event.target.value)}
                placeholder="Search by title or description"
                className="w-full rounded-xl border border-surface-200 bg-white px-3 py-2 text-sm text-ink-900 outline-none"
              />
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
          rowsPerPage={<AdminRowsPerPage value={pageSize} options={PAGE_SIZE_OPTIONS} onChange={(value) => void handlePageSizeChange(value)} />}
        />

        <AdminCrudMeta
          summary={`${totalItems} courses total${appliedQuery ? ` - filtered by "${appliedQuery}"` : ""}`}
          page={page}
          totalPages={totalPages}
        />

        {listSuccess && <p className="mt-2 text-sm text-brand-700">{listSuccess}</p>}
        {listError && <p className="mt-2 text-sm text-rose-700">{listError}</p>}

        <div className="mt-3 space-y-3">
          {courses.length === 0 && !isListPending && (
            <p className="rounded-xl border border-surface-200 bg-surface-50 px-3 py-2 text-sm text-ink-500">
              No courses found for the current criteria.
            </p>
          )}

          {courses.map((course) => (
            <AdminCourseRow
              key={course.id}
              course={course}
              onCourseUpdated={handleCourseUpdated}
              onCourseDeleted={(deletedCourse) => void handleCourseDeleted(deletedCourse)}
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
    </div>
  );
}

type AdminCourseRowProps = {
  course: InternalAdminCourseRead;
  onCourseUpdated: (course: InternalAdminCourseRead) => void;
  onCourseDeleted: (deletedCourse: { id: string; title: string }) => Promise<void> | void;
};

function AdminCourseRow({ course, onCourseUpdated, onCourseDeleted }: AdminCourseRowProps) {
  const [title, setTitle] = useState(course.title);
  const [description, setDescription] = useState(course.description ?? "");
  const [isPublished, setIsPublished] = useState(course.is_published);
  const [isExpanded, setIsExpanded] = useState(false);
  const [isInstructorsModalOpen, setIsInstructorsModalOpen] = useState(false);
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

    const payload: InternalAdminCourseUpdateRequest = {};
    const cleanTitle = title.trim();
    const cleanDescription = description.trim();

    if (!cleanTitle) {
      setError("Title cannot be blank.");
      setIsPending(false);
      return;
    }

    if (cleanTitle !== course.title) {
      payload.title = cleanTitle;
    }
    const normalizedDescription = cleanDescription.length > 0 ? cleanDescription : null;
    const currentDescription = course.description ?? null;
    if (normalizedDescription !== currentDescription) {
      payload.description = normalizedDescription;
    }
    if (isPublished !== course.is_published) {
      payload.is_published = isPublished;
    }

    if (Object.keys(payload).length === 0) {
      setSuccess("No changes to save.");
      setIsPending(false);
      return;
    }

    try {
      const response = await fetch(`/api/admin/courses/${course.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload)
      });

      const body = (await response.json()) as InternalAdminCourseRead & { detail?: string };
      if (!response.ok) {
        setError(body.detail ?? "Unable to update course.");
        return;
      }

      onCourseUpdated(body);
      setTitle(body.title);
      setDescription(body.description ?? "");
      setIsPublished(body.is_published);
      setSuccess("Saved.");
    } catch {
      setError("Unable to update course right now.");
    } finally {
      setIsPending(false);
    }
  }

  async function handleDelete() {
    setIsDeletePending(true);
    setError(null);
    setSuccess(null);

    try {
      const response = await fetch(`/api/admin/courses/${course.id}`, {
        method: "DELETE"
      });
      if (!response.ok) {
        const body = (await response.json().catch(() => null)) as { detail?: string } | null;
        setError(body?.detail ?? "Unable to delete course.");
        return;
      }

      setIsDeleteConfirmOpen(false);
      await onCourseDeleted({ id: course.id, title: course.title });
    } catch {
      setError("Unable to delete course right now.");
    } finally {
      setIsDeletePending(false);
    }
  }

  return (
    <form className="rounded-xl border border-surface-200 bg-surface-50 p-3" onSubmit={handleSave}>
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="truncate text-sm font-semibold text-ink-900">{title}</p>
          <p className="mt-0.5 text-xs text-ink-500">
            {isPublished ? "published" : "draft"}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <AdminActionIconLink
            title="Open curriculum builder"
            href={`/admin/courses/${course.id}/builder?title=${encodeURIComponent(course.title)}`}
            tone="brand"
          >
            <IconBookOpen />
          </AdminActionIconLink>
          <AdminActionIconButton
            title="Manage instructors"
            tone="brand"
            onClick={() => setIsInstructorsModalOpen(true)}
            disabled={isPending || isDeletePending}
          >
            <IconUsers />
          </AdminActionIconButton>
          <AdminActionIconButton
            title={isExpanded ? "Hide edit" : "Edit course"}
            onClick={() => setIsExpanded((prev) => !prev)}
            disabled={isPending || isDeletePending}
          >
            {isExpanded ? <IconChevron expanded /> : <IconPencil />}
          </AdminActionIconButton>
          <AdminActionIconButton
            title="Delete course"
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
        title="Confirm course deletion"
        description={`This permanently removes "${course.title}" with all sections, lessons, quizzes, and enrollments.`}
        onCancel={() => setIsDeleteConfirmOpen(false)}
        onConfirm={() => void handleDelete()}
        isPending={isDeletePending}
      />

      {isExpanded && (
        <div className="mt-3 grid gap-3 rounded-xl border border-surface-200 bg-white/80 p-3 lg:grid-cols-2 2xl:grid-cols-[minmax(0,1.5fr)_minmax(0,1.2fr)_180px]">
          <label className="space-y-1 lg:col-span-2 2xl:col-span-1">
            <span className="text-xs uppercase tracking-[0.1em] text-ink-500">Title</span>
            <input
              type="text"
              value={title}
              onChange={(event) => setTitle(event.target.value)}
              className="w-full rounded-lg border border-surface-200 bg-white px-2.5 py-2 text-sm text-ink-900 outline-none"
              required
            />
          </label>

          <label className="space-y-1 lg:col-span-2 2xl:col-span-1">
            <span className="text-xs uppercase tracking-[0.1em] text-ink-500">Description</span>
            <textarea
              value={description}
              onChange={(event) => setDescription(event.target.value)}
              className="min-h-20 w-full rounded-lg border border-surface-200 bg-white px-2.5 py-2 text-sm text-ink-900 outline-none"
            />
          </label>

          <div className="space-y-2">
            <label className="flex items-center gap-2 rounded-lg border border-surface-200 bg-white px-2.5 py-2 text-sm text-ink-700">
              <input
                type="checkbox"
                checked={isPublished}
                onChange={(event) => setIsPublished(event.target.checked)}
                className="h-4 w-4 rounded border-surface-300"
              />
              Published
            </label>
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

      <CourseInstructorsModal
        isOpen={isInstructorsModalOpen}
        courseId={course.id}
        courseTitle={title.trim() || course.title}
        onClose={() => setIsInstructorsModalOpen(false)}
      />
    </form>
  );
}

function buildCoursesUrl(page: number, pageSize: number, query: string | null): string {
  const searchParams = new URLSearchParams();
  searchParams.set("page", String(page));
  searchParams.set("page_size", String(pageSize));
  if (query && query.trim()) {
    searchParams.set("q", query.trim());
  }

  return `/api/admin/courses?${searchParams.toString()}`;
}
