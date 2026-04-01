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
import { buildCoursePickerSubtitle, buildSectionRowSubtitle, resolveSelectedEntityLabel } from "@/lib/admin-display";
import type {
  InternalAdminCoursesRead,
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
  const [listSuccess, setListSuccess] = useState<string | null>(null);

  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [createState, setCreateState] = useState<CreateFormState>({
    course_id: initialData.course_id ?? "",
    title: "",
    order_index: ""
  });
  const [selectedCourseLabel, setSelectedCourseLabel] = useState<string | null>(null);
  const [selectedCourseDescription, setSelectedCourseDescription] = useState<string | null>(null);
  const [isCoursePickerOpen, setIsCoursePickerOpen] = useState(false);
  const [selectedCourseFilterLabel, setSelectedCourseFilterLabel] = useState<string | null>(null);
  const [isCourseFilterPickerOpen, setIsCourseFilterPickerOpen] = useState(false);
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
      if (!body.course_id) {
        setSelectedCourseFilterLabel(null);
      }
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
    setListSuccess(null);

    const payload = toCreatePayload(createState);
    if (!payload) {
      setCreateError("Course and title are required.");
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
        order_index: ""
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

  async function handleSectionDeleted(deletedSection: { id: string; title: string }) {
    const shouldGoPreviousPage = sections.length === 1 && page > 1;
    await loadSections({
      page: shouldGoPreviousPage ? page - 1 : page,
      pageSize,
      query: appliedQuery || null,
      courseId: appliedCourseId || null
    });
    setListSuccess(`Section "${deletedSection.title}" deleted.`);
  }

  async function handleSearchSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setListSuccess(null);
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

    setSelectedCourseFilterLabel(null);
    setListSuccess(null);
    await loadSections({
      page: 1,
      pageSize,
      query: null,
      courseId: null
    });
  }

  async function handlePageSizeChange(value: number) {
    setListSuccess(null);
    await loadSections({
      page: 1,
      pageSize: value,
      query: appliedQuery || null,
      courseId: appliedCourseId || null
    });
  }

  async function goToPage(targetPage: number) {
    setListSuccess(null);
    await loadSections({
      page: targetPage,
      pageSize,
      query: appliedQuery || null,
      courseId: appliedCourseId || null
    });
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
      items: body.courses.map((course) => ({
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
              <span className="text-xs uppercase tracking-[0.12em] text-ink-500">Course</span>
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  value={resolveSelectedEntityLabel(
                    selectedCourseLabel,
                    Boolean(createState.course_id),
                    "Selected course from filters"
                  )}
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

            <p className="rounded-xl border border-surface-200 bg-surface-50 px-3 py-2 text-sm text-ink-600">
              Order is assigned automatically.
            </p>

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
              className="grid w-full gap-2 lg:grid-cols-2 xl:max-w-4xl 2xl:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto]"
              onSubmit={handleSearchSubmit}
            >
              <input
                type="search"
                value={queryInput}
                onChange={(event) => setQueryInput(event.target.value)}
                placeholder="Search by section title"
                className="w-full rounded-xl border border-surface-200 bg-white px-3 py-2 text-sm text-ink-900 outline-none"
              />
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  value={resolveSelectedEntityLabel(selectedCourseFilterLabel, Boolean(courseIdInput), "Course selected")}
                  readOnly
                  placeholder="Filter by course"
                  className="w-full rounded-xl border border-surface-200 bg-white px-3 py-2 text-sm text-ink-900 outline-none"
                />
                <button
                  type="button"
                  onClick={() => setIsCourseFilterPickerOpen(true)}
                  className="inline-flex items-center rounded-xl border border-surface-200 bg-white px-3 py-2 text-sm font-medium text-ink-700 transition hover:bg-surface-100"
                >
                  Pick
                </button>
                {courseIdInput && (
                  <button
                    type="button"
                    onClick={() => {
                      setCourseIdInput("");
                      setSelectedCourseFilterLabel(null);
                    }}
                    className="inline-flex items-center rounded-xl border border-surface-200 bg-white px-3 py-2 text-sm font-medium text-ink-700 transition hover:bg-surface-100"
                  >
                    Clear
                  </button>
                )}
              </div>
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
          summary={`${totalItems} sections total${appliedQuery ? ` - filtered by "${appliedQuery}"` : ""}${appliedCourseId ? " - course selected" : ""}`}
          page={page}
          totalPages={totalPages}
        />

        {listSuccess && <p className="mt-2 text-sm text-brand-700">{listSuccess}</p>}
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
              onSectionDeleted={(deletedSection) => void handleSectionDeleted(deletedSection)}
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
        isOpen={isCoursePickerOpen}
        title="Select course"
        searchPlaceholder="Search course title"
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
        isOpen={isCourseFilterPickerOpen}
        title="Filter by course"
        searchPlaceholder="Search course title"
        emptyLabel="No courses found."
        onClose={() => setIsCourseFilterPickerOpen(false)}
        onPick={(item) => {
          setCourseIdInput(item.id);
          setSelectedCourseFilterLabel(item.title);
          setIsCourseFilterPickerOpen(false);
        }}
        fetchPage={loadCoursePickerPage}
      />
    </div>
  );
}

type AdminSectionRowProps = {
  section: InternalAdminSectionRead;
  onSectionUpdated: (section: InternalAdminSectionRead) => void;
  onSectionDeleted: (deletedSection: { id: string; title: string }) => Promise<void> | void;
};

function AdminSectionRow({ section, onSectionUpdated, onSectionDeleted }: AdminSectionRowProps) {
  const [title, setTitle] = useState(section.title);
  const [orderIndex, setOrderIndex] = useState(String(section.order_index));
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

      setIsDeleteConfirmOpen(false);
      await onSectionDeleted({ id: section.id, title: section.title });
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
            {buildSectionRowSubtitle()}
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
        title="Confirm section deletion"
        description={`This permanently removes "${section.title}" and all lessons/quizzes inside it.`}
        onCancel={() => setIsDeleteConfirmOpen(false)}
        onConfirm={() => void handleDelete()}
        isPending={isDeletePending}
      />

      {isExpanded && (
        <div className="mt-3 grid gap-3 rounded-xl border border-surface-200 bg-white/80 p-3 lg:grid-cols-[minmax(0,1fr)_160px_120px]">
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
  const rawOrder = state.order_index.trim();
  const parsedOrder = rawOrder ? Number.parseInt(rawOrder, 10) : null;

  if (!courseId || !title) {
    return null;
  }
  if (parsedOrder !== null && (!Number.isFinite(parsedOrder) || parsedOrder <= 0)) {
    return null;
  }

  return {
    course_id: courseId,
    title,
    ...(parsedOrder !== null ? { order_index: parsedOrder } : {})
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
