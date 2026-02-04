"use client";

import { FormEvent, useState } from "react";

import {
  AdminActionIconButton,
  AdminCrudHeaderCard,
  AdminCrudListTopBar,
  AdminCrudMeta,
  AdminCrudPager,
  AdminRowsPerPage,
  IconChevron,
  IconPencil,
  IconTrash
} from "@/components/admin/AdminCrudLayout";
import type {
  InternalAdminSectionCreateRequest,
  InternalAdminSectionRead,
  InternalAdminSectionsRead,
  InternalAdminSectionUpdateRequest
} from "@/lib/types";

const PAGE_SIZE_OPTIONS = [10, 20, 50] as const;

type AdminSectionsManagerProps = {
  initialData: InternalAdminSectionsRead;
};

type CreateFormState = {
  course_id: string;
  title: string;
  order_index: string;
};

export function AdminSectionsManager({ initialData }: AdminSectionsManagerProps) {
  const [sections, setSections] = useState(initialData.sections);
  const [page, setPage] = useState(initialData.page);
  const [pageSize, setPageSize] = useState(initialData.page_size);
  const [totalItems, setTotalItems] = useState(initialData.total_items);
  const [totalPages, setTotalPages] = useState(initialData.total_pages);
  const [appliedQuery, setAppliedQuery] = useState(initialData.query ?? "");
  const [queryInput, setQueryInput] = useState(initialData.query ?? "");
  const [appliedCourseId, setAppliedCourseId] = useState(initialData.course_id ?? "");
  const [courseIdInput, setCourseIdInput] = useState(initialData.course_id ?? "");

  const [isListPending, setIsListPending] = useState(false);
  const [listError, setListError] = useState<string | null>(null);

  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [createState, setCreateState] = useState<CreateFormState>({
    course_id: initialData.course_id ?? "",
    title: "",
    order_index: "1"
  });
  const [createPending, setCreatePending] = useState(false);
  const [createError, setCreateError] = useState<string | null>(null);
  const [createSuccess, setCreateSuccess] = useState<string | null>(null);

  async function loadSections(options?: {
    page?: number;
    pageSize?: number;
    query?: string | null;
    courseId?: string | null;
  }) {
    const targetPage = options?.page ?? page;
    const targetPageSize = options?.pageSize ?? pageSize;
    const targetQuery = options?.query ?? appliedQuery;
    const targetCourseId = options?.courseId ?? appliedCourseId;

    setIsListPending(true);
    setListError(null);

    try {
      const response = await fetch(buildSectionsUrl(targetPage, targetPageSize, targetQuery, targetCourseId), {
        method: "GET"
      });
      const body = (await response.json()) as InternalAdminSectionsRead & { detail?: string };
      if (!response.ok) {
        setListError(body.detail ?? "Unable to load sections.");
        return;
      }

      setSections(body.sections);
      setPage(body.page);
      setPageSize(body.page_size);
      setTotalItems(body.total_items);
      setTotalPages(body.total_pages);
      setAppliedQuery(body.query ?? "");
      setQueryInput(body.query ?? "");
      setAppliedCourseId(body.course_id ?? "");
      setCourseIdInput(body.course_id ?? "");
    } catch {
      setListError("Unable to load sections right now.");
    } finally {
      setIsListPending(false);
    }
  }

  async function handleCreateSection(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setCreatePending(true);
    setCreateError(null);
    setCreateSuccess(null);

    const payload = toCreatePayload(createState);
    if (!payload) {
      setCreateError("Course, title, and valid order are required.");
      setCreatePending(false);
      return;
    }

    try {
      const response = await fetch("/api/admin/sections", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload)
      });

      const body = (await response.json()) as InternalAdminSectionRead & { detail?: string };
      if (!response.ok) {
        setCreateError(body.detail ?? "Unable to create section.");
        return;
      }

      setCreateSuccess("Section created.");
      setCreateState({
        course_id: payload.course_id,
        title: "",
        order_index: "1"
      });
      setIsCreateOpen(false);

      await loadSections({
        page: 1,
        pageSize,
        query: appliedQuery || null,
        courseId: payload.course_id
      });
    } catch {
      setCreateError("Unable to create section right now.");
    } finally {
      setCreatePending(false);
    }
  }

  function handleSectionUpdated(updatedSection: InternalAdminSectionRead) {
    setSections((prev) => prev.map((section) => (section.id === updatedSection.id ? updatedSection : section)));
  }

  async function handleSectionDeleted(_sectionId: string) {
    const shouldGoPreviousPage = sections.length === 1 && page > 1;
    await loadSections({
      page: shouldGoPreviousPage ? page - 1 : page,
      pageSize,
      query: appliedQuery || null,
      courseId: appliedCourseId || null
    });
  }

  async function handleSearchSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    await loadSections({
      page: 1,
      pageSize,
      query: queryInput.trim() || null,
      courseId: courseIdInput.trim() || null
    });
  }

  async function handleClearSearch() {
    if (!appliedQuery && !appliedCourseId && !queryInput && !courseIdInput) {
      return;
    }

    await loadSections({
      page: 1,
      pageSize,
      query: null,
      courseId: null
    });
  }

  async function handlePageSizeChange(value: number) {
    await loadSections({
      page: 1,
      pageSize: value,
      query: appliedQuery || null,
      courseId: appliedCourseId || null
    });
  }

  async function goToPage(targetPage: number) {
    await loadSections({
      page: targetPage,
      pageSize,
      query: appliedQuery || null,
      courseId: appliedCourseId || null
    });
  }

  return (
    <div className="space-y-4">
      <AdminCrudHeaderCard
        title="Sections inbox"
        description="Manage course modules with paginated controls and explicit ordering."
        isCreateOpen={isCreateOpen}
        createLabel="Create new section"
        onToggleCreate={() => {
          setIsCreateOpen((prev) => !prev);
          setCreateError(null);
          setCreateSuccess(null);
        }}
      />

      {isCreateOpen && (
        <section className="rounded-2xl border border-white/70 bg-white/85 p-4 shadow-soft backdrop-blur">
          <h3 className="text-lg font-semibold text-ink-900">Create section</h3>
          <form className="mt-3 grid gap-3 md:grid-cols-2" onSubmit={handleCreateSection}>
            <label className="space-y-1">
              <span className="text-xs uppercase tracking-[0.12em] text-ink-500">Course ID</span>
              <input
                type="text"
                value={createState.course_id}
                onChange={(event) => setCreateState((prev) => ({ ...prev, course_id: event.target.value }))}
                className="w-full rounded-xl border border-surface-200 bg-white px-3 py-2 text-sm text-ink-900 outline-none"
                required
              />
            </label>

            <label className="space-y-1">
              <span className="text-xs uppercase tracking-[0.12em] text-ink-500">Order</span>
              <input
                type="number"
                min={1}
                value={createState.order_index}
                onChange={(event) => setCreateState((prev) => ({ ...prev, order_index: event.target.value }))}
                className="w-full rounded-xl border border-surface-200 bg-white px-3 py-2 text-sm text-ink-900 outline-none"
                required
              />
            </label>

            <label className="space-y-1 md:col-span-2">
              <span className="text-xs uppercase tracking-[0.12em] text-ink-500">Title</span>
              <input
                type="text"
                value={createState.title}
                onChange={(event) => setCreateState((prev) => ({ ...prev, title: event.target.value }))}
                className="w-full rounded-xl border border-surface-200 bg-white px-3 py-2 text-sm text-ink-900 outline-none"
                required
              />
            </label>

            <div className="md:col-span-2 flex items-center gap-3">
              <button
                type="submit"
                disabled={createPending}
                className="inline-flex items-center rounded-xl bg-aya-gradient px-4 py-2 text-sm font-semibold text-white shadow-float disabled:cursor-not-allowed disabled:opacity-70"
              >
                {createPending ? "Creating..." : "Create section"}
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
              className="grid w-full gap-2 md:grid-cols-2 lg:max-w-3xl lg:grid-cols-[minmax(0,1fr)_300px_auto]"
              onSubmit={handleSearchSubmit}
            >
              <input
                type="search"
                value={queryInput}
                onChange={(event) => setQueryInput(event.target.value)}
                placeholder="Search by section title"
                className="w-full rounded-xl border border-surface-200 bg-white px-3 py-2 text-sm text-ink-900 outline-none"
              />
              <input
                type="text"
                value={courseIdInput}
                onChange={(event) => setCourseIdInput(event.target.value)}
                placeholder="Filter by course ID"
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
          summary={`${totalItems} sections total${appliedQuery ? ` - filtered by "${appliedQuery}"` : ""}${
            appliedCourseId ? ` - course ${appliedCourseId}` : ""
          }`}
          page={page}
          totalPages={totalPages}
        />

        {listError && <p className="mt-2 text-sm text-rose-700">{listError}</p>}

        <div className="mt-3 space-y-3">
          {sections.length === 0 && !isListPending && (
            <p className="rounded-xl border border-surface-200 bg-surface-50 px-3 py-2 text-sm text-ink-500">
              No sections found for the current criteria.
            </p>
          )}

          {sections.map((section) => (
            <AdminSectionRow
              key={section.id}
              section={section}
              onSectionUpdated={handleSectionUpdated}
              onSectionDeleted={(sectionId) => void handleSectionDeleted(sectionId)}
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

type AdminSectionRowProps = {
  section: InternalAdminSectionRead;
  onSectionUpdated: (section: InternalAdminSectionRead) => void;
  onSectionDeleted: (sectionId: string) => Promise<void> | void;
};

function AdminSectionRow({ section, onSectionUpdated, onSectionDeleted }: AdminSectionRowProps) {
  const [title, setTitle] = useState(section.title);
  const [orderIndex, setOrderIndex] = useState(String(section.order_index));
  const [isExpanded, setIsExpanded] = useState(false);
  const [isPending, setIsPending] = useState(false);
  const [isDeletePending, setIsDeletePending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  async function handleSave(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setIsPending(true);
    setError(null);
    setSuccess(null);

    const payload: InternalAdminSectionUpdateRequest = {};
    const cleanTitle = title.trim();
    const parsedOrder = Number.parseInt(orderIndex, 10);

    if (!cleanTitle) {
      setError("Title cannot be blank.");
      setIsPending(false);
      return;
    }
    if (!Number.isFinite(parsedOrder) || parsedOrder <= 0) {
      setError("Order must be a positive integer.");
      setIsPending(false);
      return;
    }

    if (cleanTitle !== section.title) {
      payload.title = cleanTitle;
    }
    if (parsedOrder !== section.order_index) {
      payload.order_index = parsedOrder;
    }

    if (Object.keys(payload).length === 0) {
      setSuccess("No changes to save.");
      setIsPending(false);
      return;
    }

    try {
      const response = await fetch(`/api/admin/sections/${section.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload)
      });

      const body = (await response.json()) as InternalAdminSectionRead & { detail?: string };
      if (!response.ok) {
        setError(body.detail ?? "Unable to update section.");
        return;
      }

      onSectionUpdated(body);
      setTitle(body.title);
      setOrderIndex(String(body.order_index));
      setSuccess("Saved.");
    } catch {
      setError("Unable to update section right now.");
    } finally {
      setIsPending(false);
    }
  }

  async function handleDelete() {
    const confirmed = window.confirm(
      `Delete section "${section.title}"? Lessons and quizzes inside this section will be removed.`
    );
    if (!confirmed) {
      return;
    }

    setIsDeletePending(true);
    setError(null);
    setSuccess(null);

    try {
      const response = await fetch(`/api/admin/sections/${section.id}`, {
        method: "DELETE"
      });
      if (!response.ok) {
        const body = (await response.json().catch(() => null)) as { detail?: string } | null;
        setError(body?.detail ?? "Unable to delete section.");
        return;
      }

      await onSectionDeleted(section.id);
    } catch {
      setError("Unable to delete section right now.");
    } finally {
      setIsDeletePending(false);
    }
  }

  return (
    <form className="rounded-xl border border-surface-200 bg-surface-50 p-3" onSubmit={handleSave}>
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="truncate text-sm font-semibold text-ink-900">
            {section.order_index}. {title}
          </p>
          <p className="mt-0.5 text-xs text-ink-500">
            course {section.course_id.slice(0, 8)} · section {section.id.slice(0, 8)}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <AdminActionIconButton
            title={isExpanded ? "Hide edit" : "Edit section"}
            onClick={() => setIsExpanded((prev) => !prev)}
            disabled={isPending || isDeletePending}
          >
            {isExpanded ? <IconChevron expanded /> : <IconPencil />}
          </AdminActionIconButton>
          <AdminActionIconButton
            title="Delete section"
            tone="danger"
            onClick={() => void handleDelete()}
            disabled={isPending || isDeletePending}
          >
            <IconTrash />
          </AdminActionIconButton>
        </div>
      </div>

      {isExpanded && (
        <div className="mt-3 grid gap-3 rounded-xl border border-surface-200 bg-white/80 p-3 md:grid-cols-[minmax(0,1fr)_160px_120px]">
          <label className="space-y-1">
            <span className="text-xs uppercase tracking-[0.1em] text-ink-500">Title</span>
            <input
              type="text"
              value={title}
              onChange={(event) => setTitle(event.target.value)}
              className="w-full rounded-lg border border-surface-200 bg-white px-2.5 py-2 text-sm text-ink-900 outline-none"
              required
            />
          </label>

          <label className="space-y-1">
            <span className="text-xs uppercase tracking-[0.1em] text-ink-500">Order</span>
            <input
              type="number"
              min={1}
              value={orderIndex}
              onChange={(event) => setOrderIndex(event.target.value)}
              className="w-full rounded-lg border border-surface-200 bg-white px-2.5 py-2 text-sm text-ink-900 outline-none"
              required
            />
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

function toCreatePayload(state: CreateFormState): InternalAdminSectionCreateRequest | null {
  const courseId = state.course_id.trim();
  const title = state.title.trim();
  const orderIndex = Number.parseInt(state.order_index, 10);

  if (!courseId || !title || !Number.isFinite(orderIndex) || orderIndex <= 0) {
    return null;
  }

  return {
    course_id: courseId,
    title,
    order_index: orderIndex
  };
}

function buildSectionsUrl(page: number, pageSize: number, query: string | null, courseId: string | null): string {
  const searchParams = new URLSearchParams();
  searchParams.set("page", String(page));
  searchParams.set("page_size", String(pageSize));
  if (query && query.trim()) {
    searchParams.set("q", query.trim());
  }
  if (courseId && courseId.trim()) {
    searchParams.set("course_id", courseId.trim());
  }

  return `/api/admin/sections?${searchParams.toString()}`;
}
