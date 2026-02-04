"use client";

import { FormEvent, useMemo, useState } from "react";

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
  InternalAdminQuizCreateRequest,
  InternalAdminQuizRead,
  InternalAdminQuizzesRead,
  InternalAdminQuizUpdateRequest
} from "@/lib/types";

const PAGE_SIZE_OPTIONS = [10, 20, 50] as const;

type AdminQuizzesManagerProps = {
  initialData: InternalAdminQuizzesRead;
};

type CreateFormState = {
  section_id: string;
  title: string;
  order_index: string;
  is_required: boolean;
  content_json: string;
};

export function AdminQuizzesManager({ initialData }: AdminQuizzesManagerProps) {
  const [quizzes, setQuizzes] = useState(initialData.quizzes);
  const [page, setPage] = useState(initialData.page);
  const [pageSize, setPageSize] = useState(initialData.page_size);
  const [totalItems, setTotalItems] = useState(initialData.total_items);
  const [totalPages, setTotalPages] = useState(initialData.total_pages);

  const [appliedQuery, setAppliedQuery] = useState(initialData.query ?? "");
  const [queryInput, setQueryInput] = useState(initialData.query ?? "");
  const [appliedSectionId, setAppliedSectionId] = useState(initialData.section_id ?? "");
  const [sectionIdInput, setSectionIdInput] = useState(initialData.section_id ?? "");
  const [appliedCourseId, setAppliedCourseId] = useState(initialData.course_id ?? "");
  const [courseIdInput, setCourseIdInput] = useState(initialData.course_id ?? "");

  const [isListPending, setIsListPending] = useState(false);
  const [listError, setListError] = useState<string | null>(null);

  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [createState, setCreateState] = useState<CreateFormState>({
    section_id: initialData.section_id ?? "",
    title: "",
    order_index: "1",
    is_required: true,
    content_json: JSON.stringify(defaultQuizTemplate(), null, 2)
  });
  const [createPending, setCreatePending] = useState(false);
  const [createError, setCreateError] = useState<string | null>(null);
  const [createSuccess, setCreateSuccess] = useState<string | null>(null);

  const filtersSummary = useMemo(() => {
    const pieces = [];
    if (appliedQuery) {
      pieces.push(`query "${appliedQuery}"`);
    }
    if (appliedCourseId) {
      pieces.push(`course ${appliedCourseId}`);
    }
    if (appliedSectionId) {
      pieces.push(`section ${appliedSectionId}`);
    }
    return pieces.join(" - ");
  }, [appliedCourseId, appliedQuery, appliedSectionId]);

  async function loadQuizzes(options?: {
    page?: number;
    pageSize?: number;
    query?: string | null;
    sectionId?: string | null;
    courseId?: string | null;
  }) {
    const targetPage = options?.page ?? page;
    const targetPageSize = options?.pageSize ?? pageSize;
    const targetQuery = options?.query ?? appliedQuery;
    const targetSectionId = options?.sectionId ?? appliedSectionId;
    const targetCourseId = options?.courseId ?? appliedCourseId;

    setIsListPending(true);
    setListError(null);

    try {
      const response = await fetch(buildQuizzesUrl(targetPage, targetPageSize, targetQuery, targetSectionId, targetCourseId), {
        method: "GET"
      });
      const body = (await response.json()) as InternalAdminQuizzesRead & { detail?: string };
      if (!response.ok) {
        setListError(body.detail ?? "Unable to load quizzes.");
        return;
      }

      setQuizzes(body.quizzes);
      setPage(body.page);
      setPageSize(body.page_size);
      setTotalItems(body.total_items);
      setTotalPages(body.total_pages);

      setAppliedQuery(body.query ?? "");
      setQueryInput(body.query ?? "");
      setAppliedSectionId(body.section_id ?? "");
      setSectionIdInput(body.section_id ?? "");
      setAppliedCourseId(body.course_id ?? "");
      setCourseIdInput(body.course_id ?? "");
    } catch {
      setListError("Unable to load quizzes right now.");
    } finally {
      setIsListPending(false);
    }
  }

  async function handleCreateQuiz(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setCreatePending(true);
    setCreateError(null);
    setCreateSuccess(null);

    const payload = toCreatePayload(createState);
    if (!payload) {
      setCreateError("Section, title, order, and valid quiz content JSON are required.");
      setCreatePending(false);
      return;
    }

    try {
      const response = await fetch("/api/admin/quizzes", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload)
      });

      const body = (await response.json()) as InternalAdminQuizRead & { detail?: string };
      if (!response.ok) {
        setCreateError(body.detail ?? "Unable to create quiz.");
        return;
      }

      setCreateSuccess("Quiz created.");
      setCreateState({
        section_id: payload.section_id,
        title: "",
        order_index: "1",
        is_required: true,
        content_json: JSON.stringify(defaultQuizTemplate(), null, 2)
      });
      setIsCreateOpen(false);

      await loadQuizzes({
        page: 1,
        pageSize,
        query: appliedQuery || null,
        sectionId: payload.section_id,
        courseId: appliedCourseId || null
      });
    } catch {
      setCreateError("Unable to create quiz right now.");
    } finally {
      setCreatePending(false);
    }
  }

  function handleQuizUpdated(updatedQuiz: InternalAdminQuizRead) {
    setQuizzes((prev) => prev.map((quiz) => (quiz.id === updatedQuiz.id ? updatedQuiz : quiz)));
  }

  async function handleQuizDeleted(_quizId: string) {
    const shouldGoPreviousPage = quizzes.length === 1 && page > 1;
    await loadQuizzes({
      page: shouldGoPreviousPage ? page - 1 : page,
      pageSize,
      query: appliedQuery || null,
      sectionId: appliedSectionId || null,
      courseId: appliedCourseId || null
    });
  }

  async function handleSearchSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    await loadQuizzes({
      page: 1,
      pageSize,
      query: queryInput.trim() || null,
      sectionId: sectionIdInput.trim() || null,
      courseId: courseIdInput.trim() || null
    });
  }

  async function handleClearSearch() {
    if (!appliedQuery && !appliedSectionId && !appliedCourseId) {
      return;
    }

    await loadQuizzes({
      page: 1,
      pageSize,
      query: null,
      sectionId: null,
      courseId: null
    });
  }

  async function handlePageSizeChange(value: number) {
    await loadQuizzes({
      page: 1,
      pageSize: value,
      query: appliedQuery || null,
      sectionId: appliedSectionId || null,
      courseId: appliedCourseId || null
    });
  }

  async function goToPage(targetPage: number) {
    await loadQuizzes({
      page: targetPage,
      pageSize,
      query: appliedQuery || null,
      sectionId: appliedSectionId || null,
      courseId: appliedCourseId || null
    });
  }

  return (
    <div className="space-y-4">
      <AdminCrudHeaderCard
        title="Quizzes inbox"
        description="Dedicated quiz CRUD with paginated filters for long-term catalog growth."
        isCreateOpen={isCreateOpen}
        createLabel="Create new quiz"
        onToggleCreate={() => {
          setIsCreateOpen((prev) => !prev);
          setCreateError(null);
          setCreateSuccess(null);
        }}
      />

      {isCreateOpen && (
        <section className="rounded-2xl border border-white/70 bg-white/85 p-4 shadow-soft backdrop-blur">
          <h3 className="text-lg font-semibold text-ink-900">Create quiz</h3>
          <form className="mt-3 grid gap-3 md:grid-cols-2" onSubmit={handleCreateQuiz}>
            <label className="space-y-1">
              <span className="text-xs uppercase tracking-[0.12em] text-ink-500">Section ID</span>
              <input
                type="text"
                value={createState.section_id}
                onChange={(event) => setCreateState((prev) => ({ ...prev, section_id: event.target.value }))}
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

            <label className="flex items-center gap-2 rounded-xl border border-surface-200 bg-surface-50 px-3 py-2 text-sm text-ink-700">
              <input
                type="checkbox"
                checked={createState.is_required}
                onChange={(event) => setCreateState((prev) => ({ ...prev, is_required: event.target.checked }))}
                className="h-4 w-4 rounded border-surface-300"
              />
              Required quiz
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

            <label className="space-y-1 md:col-span-2">
              <span className="text-xs uppercase tracking-[0.12em] text-ink-500">Quiz content JSON</span>
              <textarea
                value={createState.content_json}
                onChange={(event) => setCreateState((prev) => ({ ...prev, content_json: event.target.value }))}
                className="min-h-28 w-full rounded-xl border border-surface-200 bg-white px-3 py-2 font-mono text-xs text-ink-900 outline-none sm:min-h-36"
              />
            </label>

            <div className="md:col-span-2 flex items-center gap-3">
              <button
                type="submit"
                disabled={createPending}
                className="inline-flex items-center rounded-xl bg-aya-gradient px-4 py-2 text-sm font-semibold text-white shadow-float disabled:cursor-not-allowed disabled:opacity-70"
              >
                {createPending ? "Creating..." : "Create quiz"}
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
              className="grid w-full gap-2 md:grid-cols-2 xl:max-w-5xl xl:grid-cols-[minmax(0,1fr)_280px_280px_auto]"
              onSubmit={handleSearchSubmit}
            >
              <input
                type="search"
                value={queryInput}
                onChange={(event) => setQueryInput(event.target.value)}
                placeholder="Search by quiz title"
                className="w-full rounded-xl border border-surface-200 bg-white px-3 py-2 text-sm text-ink-900 outline-none"
              />
              <input
                type="text"
                value={courseIdInput}
                onChange={(event) => setCourseIdInput(event.target.value)}
                placeholder="Filter by course ID"
                className="w-full rounded-xl border border-surface-200 bg-white px-3 py-2 text-sm text-ink-900 outline-none"
              />
              <input
                type="text"
                value={sectionIdInput}
                onChange={(event) => setSectionIdInput(event.target.value)}
                placeholder="Filter by section ID"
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
          summary={`${totalItems} quizzes total${filtersSummary ? ` - ${filtersSummary}` : ""}`}
          page={page}
          totalPages={totalPages}
        />

        {listError && <p className="mt-2 text-sm text-rose-700">{listError}</p>}

        <div className="mt-3 space-y-3">
          {quizzes.length === 0 && !isListPending && (
            <p className="rounded-xl border border-surface-200 bg-surface-50 px-3 py-2 text-sm text-ink-500">
              No quizzes found for the current criteria.
            </p>
          )}

          {quizzes.map((quiz) => (
            <AdminQuizRow
              key={quiz.id}
              quiz={quiz}
              onQuizUpdated={handleQuizUpdated}
              onQuizDeleted={(quizId) => void handleQuizDeleted(quizId)}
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

type AdminQuizRowProps = {
  quiz: InternalAdminQuizRead;
  onQuizUpdated: (quiz: InternalAdminQuizRead) => void;
  onQuizDeleted: (quizId: string) => Promise<void> | void;
};

function AdminQuizRow({ quiz, onQuizUpdated, onQuizDeleted }: AdminQuizRowProps) {
  const [title, setTitle] = useState(quiz.title);
  const [orderIndex, setOrderIndex] = useState(String(quiz.order_index));
  const [isRequired, setIsRequired] = useState(quiz.is_required);
  const [contentJson, setContentJson] = useState(JSON.stringify(quiz.content, null, 2));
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

    const payload: InternalAdminQuizUpdateRequest = {};
    const cleanTitle = title.trim();
    const parsedOrder = Number.parseInt(orderIndex, 10);
    const parsedContent = parseJsonObject(contentJson);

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
    if (!parsedContent) {
      setError("Content must be valid JSON object.");
      setIsPending(false);
      return;
    }

    if (cleanTitle !== quiz.title) {
      payload.title = cleanTitle;
    }
    if (parsedOrder !== quiz.order_index) {
      payload.order_index = parsedOrder;
    }
    if (isRequired !== quiz.is_required) {
      payload.is_required = isRequired;
    }
    if (canonicalJson(parsedContent) !== canonicalJson(quiz.content)) {
      payload.content = parsedContent;
    }

    if (Object.keys(payload).length === 0) {
      setSuccess("No changes to save.");
      setIsPending(false);
      return;
    }

    try {
      const response = await fetch(`/api/admin/quizzes/${quiz.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload)
      });

      const body = (await response.json()) as InternalAdminQuizRead & { detail?: string };
      if (!response.ok) {
        setError(body.detail ?? "Unable to update quiz.");
        return;
      }

      onQuizUpdated(body);
      setTitle(body.title);
      setOrderIndex(String(body.order_index));
      setIsRequired(body.is_required);
      setContentJson(JSON.stringify(body.content, null, 2));
      setSuccess("Saved.");
    } catch {
      setError("Unable to update quiz right now.");
    } finally {
      setIsPending(false);
    }
  }

  async function handleDelete() {
    const confirmed = window.confirm(`Delete quiz "${quiz.title}"? This action cannot be undone.`);
    if (!confirmed) {
      return;
    }

    setIsDeletePending(true);
    setError(null);
    setSuccess(null);

    try {
      const response = await fetch(`/api/admin/quizzes/${quiz.id}`, {
        method: "DELETE"
      });
      if (!response.ok) {
        const body = (await response.json().catch(() => null)) as { detail?: string } | null;
        setError(body?.detail ?? "Unable to delete quiz.");
        return;
      }

      await onQuizDeleted(quiz.id);
    } catch {
      setError("Unable to delete quiz right now.");
    } finally {
      setIsDeletePending(false);
    }
  }

  return (
    <form className="rounded-xl border border-surface-200 bg-surface-50 p-3" onSubmit={handleSave}>
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="truncate text-sm font-semibold text-ink-900">
            {quiz.order_index}. {title}
          </p>
          <p className="mt-0.5 text-xs text-ink-500">
            quiz · {isRequired ? "required" : "optional"} · {quiz.section_id.slice(0, 8)}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <AdminActionIconButton
            title={isExpanded ? "Hide edit" : "Edit quiz"}
            onClick={() => setIsExpanded((prev) => !prev)}
            disabled={isPending || isDeletePending}
          >
            {isExpanded ? <IconChevron expanded /> : <IconPencil />}
          </AdminActionIconButton>
          <AdminActionIconButton
            title="Delete quiz"
            tone="danger"
            onClick={() => void handleDelete()}
            disabled={isPending || isDeletePending}
          >
            <IconTrash />
          </AdminActionIconButton>
        </div>
      </div>

      {isExpanded && (
        <div className="mt-3 grid gap-3 rounded-xl border border-surface-200 bg-white/80 p-3 md:grid-cols-[minmax(0,1fr)_120px_140px_120px]">
          <label className="space-y-1 md:col-span-4">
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

          <label className="space-y-1">
            <span className="text-xs uppercase tracking-[0.1em] text-ink-500">Type</span>
            <input
              type="text"
              value="quiz"
              disabled
              className="w-full rounded-lg border border-surface-200 bg-surface-100 px-2.5 py-2 text-sm text-ink-700 outline-none"
            />
          </label>

          <label className="flex items-center gap-2 rounded-lg border border-surface-200 bg-white px-2.5 py-2 text-sm text-ink-700">
            <input
              type="checkbox"
              checked={isRequired}
              onChange={(event) => setIsRequired(event.target.checked)}
              className="h-4 w-4 rounded border-surface-300"
            />
            Required
          </label>

          <button
            type="submit"
            disabled={isPending || isDeletePending}
            className="rounded-lg border border-brand-300 bg-brand-100 px-3 py-2 text-sm font-medium text-brand-700 transition hover:bg-brand-50 disabled:cursor-not-allowed disabled:opacity-70"
          >
            {isPending ? "Saving..." : "Save"}
          </button>

          <label className="space-y-1 md:col-span-4">
            <span className="text-xs uppercase tracking-[0.1em] text-ink-500">Quiz content JSON</span>
            <textarea
              value={contentJson}
              onChange={(event) => setContentJson(event.target.value)}
              className="min-h-24 w-full rounded-lg border border-surface-200 bg-white px-2.5 py-2 font-mono text-xs text-ink-900 outline-none sm:min-h-32"
            />
          </label>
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

function toCreatePayload(state: CreateFormState): InternalAdminQuizCreateRequest | null {
  const sectionId = state.section_id.trim();
  const title = state.title.trim();
  const orderIndex = Number.parseInt(state.order_index, 10);
  const content = parseJsonObject(state.content_json);

  if (!sectionId || !title || !Number.isFinite(orderIndex) || orderIndex <= 0 || !content) {
    return null;
  }

  return {
    section_id: sectionId,
    title,
    content,
    order_index: orderIndex,
    is_required: state.is_required
  };
}

function parseJsonObject(raw: string): Record<string, unknown> | null {
  try {
    const parsed = JSON.parse(raw);
    if (typeof parsed === "object" && parsed !== null && !Array.isArray(parsed)) {
      return parsed as Record<string, unknown>;
    }
    return null;
  } catch {
    return null;
  }
}

function canonicalJson(value: Record<string, unknown>): string {
  return JSON.stringify(value);
}

function defaultQuizTemplate(): Record<string, unknown> {
  return {
    questions: [
      {
        id: "00000000-0000-0000-0000-000000000001",
        type: "multiple_choice",
        question: "Sample question?",
        options: ["Option A", "Option B"],
        correct_answer: "Option A"
      }
    ],
    passing_score: 70
  };
}

function buildQuizzesUrl(
  page: number,
  pageSize: number,
  query: string | null,
  sectionId: string | null,
  courseId: string | null
): string {
  const searchParams = new URLSearchParams();
  searchParams.set("page", String(page));
  searchParams.set("page_size", String(pageSize));
  if (query && query.trim()) {
    searchParams.set("q", query.trim());
  }
  if (sectionId && sectionId.trim()) {
    searchParams.set("section_id", sectionId.trim());
  }
  if (courseId && courseId.trim()) {
    searchParams.set("course_id", courseId.trim());
  }

  return `/api/admin/quizzes?${searchParams.toString()}`;
}
