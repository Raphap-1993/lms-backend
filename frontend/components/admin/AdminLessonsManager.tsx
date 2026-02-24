"use client";

import Link from "next/link";
import { FormEvent, useMemo, useState } from "react";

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
import { RichTextComposer } from "@/components/editor/RichTextComposer";
import {
  buildCoursePickerSubtitle,
  buildLessonRowSubtitle,
  buildSectionPickerSubtitle,
  resolveSelectedEntityLabel
} from "@/lib/admin-display";
import {
  DEFAULT_VIDEO_DOWNLOAD_LABEL,
  readTextLessonBody,
  readVideoDownloadLabel,
  readVideoDownloadUrl
} from "@/lib/lesson-rich-text";
import type {
  InternalAdminCoursesRead,
  InternalAdminLessonCreateRequest,
  InternalAdminLessonRead,
  InternalAdminLessonsRead,
  InternalAdminLessonType,
  InternalAdminLessonUpdateRequest,
  InternalAdminSectionsRead
} from "@/lib/types";

const PAGE_SIZE_OPTIONS = [10, 20, 50] as const;
const LESSON_TYPE_OPTIONS: readonly InternalAdminLessonType[] = ["video", "text", "quiz"];
const VIDEO_DRAFT_PLACEHOLDER_URL = "cloudflare://pending-upload";
type LessonTypeFilter = InternalAdminLessonType | "";

type AdminLessonsManagerProps = {
  initialData: InternalAdminLessonsRead;
};

type CreateFormState = {
  section_id: string;
  title: string;
  lesson_type: InternalAdminLessonType;
  order_index: string;
  is_required: boolean;
  content_json: string;
};

export function AdminLessonsManager({ initialData }: AdminLessonsManagerProps) {
  const [lessons, setLessons] = useState(initialData.lessons);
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
  const [appliedLessonType, setAppliedLessonType] = useState<LessonTypeFilter>(initialData.lesson_type ?? "");
  const [lessonTypeInput, setLessonTypeInput] = useState<LessonTypeFilter>(initialData.lesson_type ?? "");

  const [isListPending, setIsListPending] = useState(false);
  const [listError, setListError] = useState<string | null>(null);
  const [listSuccess, setListSuccess] = useState<string | null>(null);

  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [createState, setCreateState] = useState<CreateFormState>({
    section_id: initialData.section_id ?? "",
    title: "",
    lesson_type: "text",
    order_index: "",
    is_required: true,
    content_json: JSON.stringify(templateForLessonType("text"), null, 2)
  });
  const [selectedSectionLabel, setSelectedSectionLabel] = useState<string | null>(null);
  const [selectedSectionDescription, setSelectedSectionDescription] = useState<string | null>(null);
  const [isSectionPickerOpen, setIsSectionPickerOpen] = useState(false);
  const [selectedSectionFilterLabel, setSelectedSectionFilterLabel] = useState<string | null>(null);
  const [isSectionFilterPickerOpen, setIsSectionFilterPickerOpen] = useState(false);
  const [selectedCourseFilterLabel, setSelectedCourseFilterLabel] = useState<string | null>(null);
  const [isCourseFilterPickerOpen, setIsCourseFilterPickerOpen] = useState(false);
  const [isAdvancedEditorOpen, setIsAdvancedEditorOpen] = useState(false);
  const [textBodyInput, setTextBodyInput] = useState(readTextLessonBody(templateForLessonType("text")));
  const [createVideoDownloadUrlInput, setCreateVideoDownloadUrlInput] = useState(
    readVideoDownloadUrl(templateForLessonType("video"))
  );
  const [createVideoDownloadLabelInput, setCreateVideoDownloadLabelInput] = useState(
    readVideoDownloadLabel(templateForLessonType("video"))
  );
  const [createPending, setCreatePending] = useState(false);
  const [createError, setCreateError] = useState<string | null>(null);
  const [createSuccess, setCreateSuccess] = useState<string | null>(null);

  const filtersSummary = useMemo(() => {
    const pieces = [];
    if (appliedQuery) {
      pieces.push(`query "${appliedQuery}"`);
    }
    if (appliedCourseId) {
      pieces.push("course selected");
    }
    if (appliedSectionId) {
      pieces.push("section selected");
    }
    if (appliedLessonType) {
      pieces.push(`type ${appliedLessonType}`);
    }
    return pieces.join(" - ");
  }, [appliedCourseId, appliedLessonType, appliedQuery, appliedSectionId]);

  const videoBuilderHref = useMemo(() => {
    const selectedCourseId = (courseIdInput.trim() || appliedCourseId.trim()).trim();
    if (selectedCourseId) {
      return `/admin/courses/${selectedCourseId}/builder`;
    }
    return "/admin/courses";
  }, [appliedCourseId, courseIdInput]);

  async function loadLessons(options?: {
    page?: number;
    pageSize?: number;
    query?: string | null;
    sectionId?: string | null;
    courseId?: string | null;
    lessonType?: InternalAdminLessonType | null;
  }) {
    const targetPage = options?.page ?? page;
    const targetPageSize = options?.pageSize ?? pageSize;
    const targetQuery = options?.query ?? appliedQuery;
    const targetSectionId = options?.sectionId ?? appliedSectionId;
    const targetCourseId = options?.courseId ?? appliedCourseId;
    const targetLessonType = options?.lessonType ?? (appliedLessonType || null);

    setIsListPending(true);
    setListError(null);

    try {
      const response = await fetch(
        buildLessonsUrl(targetPage, targetPageSize, targetQuery, targetSectionId, targetCourseId, targetLessonType),
        { method: "GET" }
      );
      const body = (await response.json()) as InternalAdminLessonsRead & { detail?: string };
      if (!response.ok) {
        setListError(body.detail ?? "Unable to load lessons.");
        return;
      }

      setLessons(body.lessons);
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
      setAppliedLessonType(body.lesson_type ?? "");
      setLessonTypeInput(body.lesson_type ?? "");
      if (!body.section_id) {
        setSelectedSectionFilterLabel(null);
      }
      if (!body.course_id) {
        setSelectedCourseFilterLabel(null);
      }
    } catch {
      setListError("Unable to load lessons right now.");
    } finally {
      setIsListPending(false);
    }
  }

  async function handleCreateLesson(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setCreatePending(true);
    setCreateError(null);
    setCreateSuccess(null);
    setListSuccess(null);

    const payload = toCreatePayload(createState);
    if (!payload) {
      setCreateError("Section, title, and valid content JSON are required.");
      setCreatePending(false);
      return;
    }

    try {
      const response = await fetch("/api/admin/lessons", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload)
      });

      const body = (await response.json()) as InternalAdminLessonRead & { detail?: string };
      if (!response.ok) {
        setCreateError(body.detail ?? "Unable to create lesson.");
        return;
      }

      setCreateSuccess("Lesson created.");
      setCreateState({
        section_id: payload.section_id,
        title: "",
        lesson_type: payload.lesson_type,
        order_index: "",
        is_required: true,
        content_json: JSON.stringify(
          payload.lesson_type === "video"
            ? applyVideoDownloadFields(
                templateForLessonType("video"),
                readVideoDownloadUrl(templateForLessonType("video")),
                readVideoDownloadLabel(templateForLessonType("video"))
              )
            : templateForLessonType(payload.lesson_type),
          null,
          2
        )
      });
      setIsAdvancedEditorOpen(false);
      setTextBodyInput(readTextLessonBody(templateForLessonType("text")));
      setCreateVideoDownloadUrlInput(readVideoDownloadUrl(templateForLessonType("video")));
      setCreateVideoDownloadLabelInput(readVideoDownloadLabel(templateForLessonType("video")));
      setIsCreateOpen(false);

      await loadLessons({
        page: 1,
        pageSize,
        query: appliedQuery || null,
        sectionId: payload.section_id,
        courseId: appliedCourseId || null,
        lessonType: appliedLessonType ? appliedLessonType : null
      });
    } catch {
      setCreateError("Unable to create lesson right now.");
    } finally {
      setCreatePending(false);
    }
  }

  function handleLessonUpdated(updatedLesson: InternalAdminLessonRead) {
    setLessons((prev) => prev.map((lesson) => (lesson.id === updatedLesson.id ? updatedLesson : lesson)));
  }

  async function handleLessonDeleted(deletedLesson: { id: string; title: string }) {
    const shouldGoPreviousPage = lessons.length === 1 && page > 1;
    await loadLessons({
      page: shouldGoPreviousPage ? page - 1 : page,
      pageSize,
      query: appliedQuery || null,
      sectionId: appliedSectionId || null,
      courseId: appliedCourseId || null,
      lessonType: appliedLessonType || null
    });
    setListSuccess(`Lesson "${deletedLesson.title}" deleted.`);
  }

  async function handleSearchSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setListSuccess(null);
    await loadLessons({
      page: 1,
      pageSize,
      query: queryInput.trim() || null,
      sectionId: sectionIdInput.trim() || null,
      courseId: courseIdInput.trim() || null,
      lessonType: lessonTypeInput ? lessonTypeInput : null
    });
  }

  async function handleClearSearch() {
    if (!appliedQuery && !appliedSectionId && !appliedCourseId && !appliedLessonType) {
      return;
    }

    setSelectedCourseFilterLabel(null);
    setSelectedSectionFilterLabel(null);
    setListSuccess(null);
    await loadLessons({
      page: 1,
      pageSize,
      query: null,
      sectionId: null,
      courseId: null,
      lessonType: null
    });
  }

  async function handlePageSizeChange(value: number) {
    setListSuccess(null);
    await loadLessons({
      page: 1,
      pageSize: value,
      query: appliedQuery || null,
      sectionId: appliedSectionId || null,
      courseId: appliedCourseId || null,
      lessonType: appliedLessonType ? appliedLessonType : null
    });
  }

  async function goToPage(targetPage: number) {
    setListSuccess(null);
    await loadLessons({
      page: targetPage,
      pageSize,
      query: appliedQuery || null,
      sectionId: appliedSectionId || null,
      courseId: appliedCourseId || null,
      lessonType: appliedLessonType ? appliedLessonType : null
    });
  }

  async function loadSectionPickerPage(params: {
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
    if (courseIdInput.trim()) {
      searchParams.set("course_id", courseIdInput.trim());
    }

    const response = await fetch(`/api/admin/sections?${searchParams.toString()}`, { method: "GET" });
    const body = (await response.json()) as InternalAdminSectionsRead & { detail?: string };
    if (!response.ok) {
      throw new Error(body.detail ?? "Unable to load sections.");
    }

    return {
      items: body.sections.map((section) => ({
        id: section.id,
        title: `${section.order_index}. ${section.title}`,
        subtitle: buildSectionPickerSubtitle(section.order_index, Boolean(courseIdInput.trim()))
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
      items: body.courses.map((course) => ({
        id: course.id,
        title: course.title,
        subtitle: buildCoursePickerSubtitle(course.description, course.is_published)
      })),
      page: body.page,
      totalPages: body.total_pages
    };
  }

  function updateCreateVideoContent(
    patch: Record<string, unknown>,
    nextDownloadUrl: string = createVideoDownloadUrlInput,
    nextDownloadLabel: string = createVideoDownloadLabelInput
  ) {
    const parsed = parseJsonObject(createState.content_json) ?? {};
    const hasVideoSource =
      typeof parsed.embed_url === "string" ||
      typeof parsed.stream_id === "string";
    const base = hasVideoSource ? parsed : { ...templateForLessonType("video"), ...parsed };
    const normalized = applyVideoDownloadFields(
      {
        ...base,
        ...patch
      },
      nextDownloadUrl,
      nextDownloadLabel
    );
    setCreateState((prev) => ({
      ...prev,
      content_json: JSON.stringify(normalized, null, 2)
    }));
  }

  function handleLessonTypeChange(nextType: InternalAdminLessonType) {
    if (nextType === "text") {
      const nextContent = { body: textBodyInput.trim() ? textBodyInput : readTextLessonBody(templateForLessonType("text")) };
      setCreateState((prev) => ({
        ...prev,
        lesson_type: nextType,
        content_json: JSON.stringify(nextContent, null, 2)
      }));
      return;
    }

    if (nextType === "video") {
      setCreateState((prev) => ({
        ...prev,
        lesson_type: nextType,
        content_json: JSON.stringify(
          applyVideoDownloadFields(
            templateForLessonType("video"),
            createVideoDownloadUrlInput,
            createVideoDownloadLabelInput
          ),
          null,
          2
        )
      }));
      return;
    }

    setCreateState((prev) => ({
      ...prev,
      lesson_type: nextType,
      content_json: JSON.stringify(templateForLessonType(nextType), null, 2)
    }));
  }

  return (
    <div className="space-y-4">
      <AdminCrudHeaderCard
        title="Lessons inbox"
        description="Paginated lesson operations with section/course filters and JSON content control."
        isCreateOpen={isCreateOpen}
        createLabel="Create new lesson"
        onToggleCreate={() => {
          setIsCreateOpen((prev) => !prev);
          setCreateError(null);
          setCreateSuccess(null);
        }}
      />

      {isCreateOpen && (
        <section className="rounded-2xl border border-white/70 bg-white/85 p-4 shadow-soft backdrop-blur">
          <h3 className="text-lg font-semibold text-ink-900">Create lesson</h3>
          <form className="mt-3 grid gap-3 md:grid-cols-2" onSubmit={handleCreateLesson}>
            <label className="space-y-1">
              <span className="text-xs uppercase tracking-[0.12em] text-ink-500">Section / module</span>
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  value={resolveSelectedEntityLabel(
                    selectedSectionLabel,
                    Boolean(createState.section_id),
                    "Selected section from filters"
                  )}
                  readOnly
                  placeholder="Select a section"
                  className="w-full rounded-xl border border-surface-200 bg-surface-50 px-3 py-2 text-sm text-ink-700 outline-none"
                />
                <button
                  type="button"
                  onClick={() => setIsSectionPickerOpen(true)}
                  className="whitespace-nowrap rounded-xl border border-surface-200 bg-white px-3 py-2 text-xs font-medium text-ink-700 transition hover:bg-surface-100"
                >
                  Select
                </button>
              </div>
              <p className="text-xs text-ink-500">{selectedSectionDescription ?? "Pick a module from the selector."}</p>
            </label>

            <p className="rounded-xl border border-surface-200 bg-surface-50 px-3 py-2 text-sm text-ink-600">
              Lesson order is assigned automatically.
            </p>

            <label className="space-y-1">
              <span className="text-xs uppercase tracking-[0.12em] text-ink-500">Lesson type</span>
              <select
                value={createState.lesson_type}
                onChange={(event) => handleLessonTypeChange(event.target.value as InternalAdminLessonType)}
                className="w-full rounded-xl border border-surface-200 bg-white px-3 py-2 text-sm text-ink-900 outline-none"
              >
                {LESSON_TYPE_OPTIONS.map((lessonType) => (
                  <option key={lessonType} value={lessonType}>
                    {lessonType}
                  </option>
                ))}
              </select>
            </label>

            <label className="flex items-center gap-2 rounded-xl border border-surface-200 bg-surface-50 px-3 py-2 text-sm text-ink-700">
              <input
                type="checkbox"
                checked={createState.is_required}
                onChange={(event) => setCreateState((prev) => ({ ...prev, is_required: event.target.checked }))}
                className="h-4 w-4 rounded border-surface-300"
              />
              Required lesson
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

            {createState.lesson_type === "text" && (
              <label className="space-y-1 md:col-span-2">
                <span className="text-xs uppercase tracking-[0.12em] text-ink-500">Lesson body</span>
                <RichTextComposer
                  value={textBodyInput}
                  onChange={(nextValue) => {
                    setTextBodyInput(nextValue);
                    setCreateState((prev) => ({
                      ...prev,
                      content_json: JSON.stringify({ body: nextValue }, null, 2)
                    }));
                  }}
                />
              </label>
            )}

            {createState.lesson_type === "video" && (
              <div className="space-y-2 rounded-xl border border-brand-200 bg-brand-50/60 p-3 md:col-span-2">
                <label className="space-y-1">
                  <span className="text-xs uppercase tracking-[0.12em] text-ink-500">Download URL</span>
                  <input
                    type="url"
                    value={createVideoDownloadUrlInput}
                    onChange={(event) => {
                      const nextValue = event.target.value;
                      setCreateVideoDownloadUrlInput(nextValue);
                      updateCreateVideoContent({}, nextValue, createVideoDownloadLabelInput);
                    }}
                    placeholder="https://... (PDF or MP3 link)"
                    className="w-full rounded-xl border border-surface-200 bg-white px-3 py-2 text-sm text-ink-900 outline-none"
                  />
                </label>
                <label className="space-y-1">
                  <span className="text-xs uppercase tracking-[0.12em] text-ink-500">Download button label</span>
                  <input
                    type="text"
                    value={createVideoDownloadLabelInput}
                    onChange={(event) => {
                      const nextValue = event.target.value;
                      setCreateVideoDownloadLabelInput(nextValue);
                      updateCreateVideoContent({}, createVideoDownloadUrlInput, nextValue);
                    }}
                    placeholder={DEFAULT_VIDEO_DOWNLOAD_LABEL}
                    className="w-full rounded-xl border border-surface-200 bg-white px-3 py-2 text-sm text-ink-900 outline-none"
                  />
                </label>
                <p className="text-xs uppercase tracking-[0.12em] text-brand-700">Video workflow</p>
                <p className="text-sm text-ink-700">
                  This creates a <strong>draft video lesson</strong>. After creation, attach real stream metadata from
                  Cloudflare in Course Builder.
                </p>
                <div className="flex flex-wrap gap-2">
                  <Link
                    href={videoBuilderHref}
                    className="inline-flex items-center rounded-xl border border-surface-200 bg-white px-3 py-2 text-sm font-medium text-ink-700 transition hover:bg-surface-100"
                  >
                    {videoBuilderHref === "/admin/courses" ? "Open courses" : "Open course builder"}
                  </Link>
                  <Link
                    href="/admin/settings/manual#cloudflare"
                    className="inline-flex items-center rounded-xl border border-surface-200 bg-white px-3 py-2 text-sm font-medium text-ink-700 transition hover:bg-surface-100"
                  >
                    Cloudflare guide
                  </Link>
                </div>
              </div>
            )}

            {createState.lesson_type === "quiz" && (
              <p className="md:col-span-2 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-800">
                For quizzes, use the dedicated Quizzes page for a simpler guided workflow.
              </p>
            )}

            <label className="space-y-1 md:col-span-2">
              <button
                type="button"
                onClick={() => setIsAdvancedEditorOpen((prev) => !prev)}
                className="rounded-lg border border-surface-200 bg-white px-2.5 py-1.5 text-xs font-medium text-ink-700 transition hover:bg-surface-100"
              >
                {isAdvancedEditorOpen ? "Hide advanced JSON" : "Advanced JSON"}
              </button>
              {isAdvancedEditorOpen && (
                <textarea
                  value={createState.content_json}
                  onChange={(event) => {
                    const nextValue = event.target.value;
                    setCreateState((prev) => ({ ...prev, content_json: nextValue }));
                    if (createState.lesson_type === "text") {
                      const parsed = parseJsonObject(nextValue);
                      if (parsed) {
                        setTextBodyInput(readTextLessonBody(parsed));
                      }
                    }
                    if (createState.lesson_type === "video") {
                      const parsed = parseJsonObject(nextValue);
                      if (parsed) {
                        setCreateVideoDownloadUrlInput(readVideoDownloadUrl(parsed));
                        setCreateVideoDownloadLabelInput(readVideoDownloadLabel(parsed));
                      }
                    }
                  }}
                  className="mt-2 min-h-28 w-full rounded-xl border border-surface-200 bg-white px-3 py-2 font-mono text-xs text-ink-900 outline-none sm:min-h-36"
                />
              )}
            </label>

            <div className="md:col-span-2 flex items-center gap-3">
              <button
                type="submit"
                disabled={createPending}
                className="inline-flex items-center rounded-xl bg-aya-gradient px-4 py-2 text-sm font-semibold text-white shadow-float disabled:cursor-not-allowed disabled:opacity-70"
              >
                {createPending ? "Creating..." : "Create lesson"}
              </button>
              {createError && <p className="text-sm text-rose-700">{createError}</p>}
              {createSuccess && <p className="text-sm text-brand-700">{createSuccess}</p>}
            </div>
          </form>
        </section>
      )}

      <EntityPickerModal
        isOpen={isSectionPickerOpen}
        title="Select section"
        searchPlaceholder="Search section title"
        emptyLabel="No sections found."
        onClose={() => setIsSectionPickerOpen(false)}
        onPick={(item) => {
          setCreateState((prev) => ({ ...prev, section_id: item.id }));
          setSelectedSectionLabel(item.title);
          setSelectedSectionDescription(item.subtitle ?? null);
          setSectionIdInput(item.id);
          setSelectedSectionFilterLabel(item.title);
          setIsSectionPickerOpen(false);
        }}
        fetchPage={loadSectionPickerPage}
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

      <EntityPickerModal
        isOpen={isSectionFilterPickerOpen}
        title="Filter by section"
        searchPlaceholder="Search section title"
        emptyLabel="No sections found."
        onClose={() => setIsSectionFilterPickerOpen(false)}
        onPick={(item) => {
          setSectionIdInput(item.id);
          setSelectedSectionFilterLabel(item.title);
          setIsSectionFilterPickerOpen(false);
        }}
        fetchPage={loadSectionPickerPage}
      />

      <section className="rounded-2xl border border-white/70 bg-white/85 p-4 shadow-soft backdrop-blur">
        <AdminCrudListTopBar
          filters={
            <form
              className="grid w-full gap-2 lg:grid-cols-2 xl:max-w-5xl 2xl:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_minmax(0,1fr)_160px_auto]"
              onSubmit={handleSearchSubmit}
            >
              <input
                type="search"
                value={queryInput}
                onChange={(event) => setQueryInput(event.target.value)}
                placeholder="Search by lesson title"
                className="w-full rounded-xl border border-surface-200 bg-white px-3 py-2 text-sm text-ink-900 outline-none"
              />
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  value={resolveSelectedEntityLabel(
                    selectedCourseFilterLabel,
                    Boolean(courseIdInput),
                    "Course selected"
                  )}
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
                <input
                  type="text"
                  value={resolveSelectedEntityLabel(
                    selectedSectionFilterLabel,
                    Boolean(sectionIdInput),
                    "Section selected"
                  )}
                  readOnly
                  placeholder="Filter by section"
                  className="w-full rounded-xl border border-surface-200 bg-white px-3 py-2 text-sm text-ink-900 outline-none"
                />
                <button
                  type="button"
                  onClick={() => setIsSectionFilterPickerOpen(true)}
                  className="inline-flex items-center rounded-xl border border-surface-200 bg-white px-3 py-2 text-sm font-medium text-ink-700 transition hover:bg-surface-100"
                >
                  Pick
                </button>
                {sectionIdInput && (
                  <button
                    type="button"
                    onClick={() => {
                      setSectionIdInput("");
                      setSelectedSectionFilterLabel(null);
                    }}
                    className="inline-flex items-center rounded-xl border border-surface-200 bg-white px-3 py-2 text-sm font-medium text-ink-700 transition hover:bg-surface-100"
                  >
                    Clear
                  </button>
                )}
              </div>
              <select
                value={lessonTypeInput}
                onChange={(event) => setLessonTypeInput(event.target.value as InternalAdminLessonType | "")}
                className="w-full rounded-xl border border-surface-200 bg-white px-3 py-2 text-sm text-ink-900 outline-none"
              >
                <option value="">All types</option>
                {LESSON_TYPE_OPTIONS.map((lessonType) => (
                  <option key={lessonType} value={lessonType}>
                    {lessonType}
                  </option>
                ))}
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
          rowsPerPage={<AdminRowsPerPage value={pageSize} options={PAGE_SIZE_OPTIONS} onChange={(value) => void handlePageSizeChange(value)} />}
        />

        <AdminCrudMeta
          summary={`${totalItems} lessons total${filtersSummary ? ` - ${filtersSummary}` : ""}`}
          page={page}
          totalPages={totalPages}
        />

        {listSuccess && <p className="mt-2 text-sm text-brand-700">{listSuccess}</p>}
        {listError && <p className="mt-2 text-sm text-rose-700">{listError}</p>}

        <div className="mt-3 space-y-3">
          {lessons.length === 0 && !isListPending && (
            <p className="rounded-xl border border-surface-200 bg-surface-50 px-3 py-2 text-sm text-ink-500">
              No lessons found for the current criteria.
            </p>
          )}

          {lessons.map((lesson) => (
            <AdminLessonRow
              key={lesson.id}
              lesson={lesson}
              onLessonUpdated={handleLessonUpdated}
              onLessonDeleted={(deletedLesson) => void handleLessonDeleted(deletedLesson)}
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

type AdminLessonRowProps = {
  lesson: InternalAdminLessonRead;
  onLessonUpdated: (lesson: InternalAdminLessonRead) => void;
  onLessonDeleted: (deletedLesson: { id: string; title: string }) => Promise<void> | void;
};

function AdminLessonRow({ lesson, onLessonUpdated, onLessonDeleted }: AdminLessonRowProps) {
  const isVideoLesson = lesson.lesson_type === "video";
  const isTextLesson = lesson.lesson_type === "text";
  const [title, setTitle] = useState(lesson.title);
  const [orderIndex, setOrderIndex] = useState(String(lesson.order_index));
  const [isRequired, setIsRequired] = useState(lesson.is_required);
  const [contentJson, setContentJson] = useState(JSON.stringify(lesson.content, null, 2));
  const [textBodyInput, setTextBodyInput] = useState(readTextLessonBody(lesson.content));
  const [videoDownloadUrlInput, setVideoDownloadUrlInput] = useState(readVideoDownloadUrl(lesson.content));
  const [videoDownloadLabelInput, setVideoDownloadLabelInput] = useState(readVideoDownloadLabel(lesson.content));
  const [isAdvancedEditorOpen, setIsAdvancedEditorOpen] = useState(false);
  const [isExpanded, setIsExpanded] = useState(false);
  const [isDeleteConfirmOpen, setIsDeleteConfirmOpen] = useState(false);
  const [isPending, setIsPending] = useState(false);
  const [isDeletePending, setIsDeletePending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  function updateVideoContentJson(
    nextDownloadUrl: string = videoDownloadUrlInput,
    nextDownloadLabel: string = videoDownloadLabelInput
  ) {
    const parsed = parseJsonObject(contentJson) ?? {};
    const hasVideoSource =
      typeof parsed.embed_url === "string" ||
      typeof parsed.stream_id === "string";
    const base = hasVideoSource ? parsed : { ...templateForLessonType("video"), ...parsed };
    const normalized = applyVideoDownloadFields(base, nextDownloadUrl, nextDownloadLabel);
    setContentJson(JSON.stringify(normalized, null, 2));
  }

  async function handleSave(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setIsPending(true);
    setError(null);
    setSuccess(null);

    const payload: InternalAdminLessonUpdateRequest = {};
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

    if (cleanTitle !== lesson.title) {
      payload.title = cleanTitle;
    }
    if (parsedOrder !== lesson.order_index) {
      payload.order_index = parsedOrder;
    }
    if (isRequired !== lesson.is_required) {
      payload.is_required = isRequired;
    }
    if (canonicalJson(parsedContent) !== canonicalJson(lesson.content)) {
      payload.content = parsedContent;
    }

    if (Object.keys(payload).length === 0) {
      setSuccess("No changes to save.");
      setIsPending(false);
      return;
    }

    try {
      const response = await fetch(`/api/admin/lessons/${lesson.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload)
      });

      const body = (await response.json()) as InternalAdminLessonRead & { detail?: string };
      if (!response.ok) {
        setError(body.detail ?? "Unable to update lesson.");
        return;
      }

      onLessonUpdated(body);
      setTitle(body.title);
      setOrderIndex(String(body.order_index));
      setIsRequired(body.is_required);
      setContentJson(JSON.stringify(body.content, null, 2));
      if (isTextLesson) {
        setTextBodyInput(readTextLessonBody(body.content));
      }
      if (isVideoLesson) {
        setVideoDownloadUrlInput(readVideoDownloadUrl(body.content));
        setVideoDownloadLabelInput(readVideoDownloadLabel(body.content));
      }
      setSuccess("Saved.");
    } catch {
      setError("Unable to update lesson right now.");
    } finally {
      setIsPending(false);
    }
  }

  async function handleDelete() {
    setIsDeletePending(true);
    setError(null);
    setSuccess(null);

    try {
      const response = await fetch(`/api/admin/lessons/${lesson.id}`, {
        method: "DELETE"
      });
      if (!response.ok) {
        const body = (await response.json().catch(() => null)) as { detail?: string } | null;
        setError(body?.detail ?? "Unable to delete lesson.");
        return;
      }

      setIsDeleteConfirmOpen(false);
      await onLessonDeleted({ id: lesson.id, title: lesson.title });
    } catch {
      setError("Unable to delete lesson right now.");
    } finally {
      setIsDeletePending(false);
    }
  }

  return (
    <form className="rounded-xl border border-surface-200 bg-surface-50 p-3" onSubmit={handleSave}>
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="truncate text-sm font-semibold text-ink-900">
            {lesson.order_index}. {title}
          </p>
          <p className="mt-0.5 text-xs text-ink-500">
            {buildLessonRowSubtitle(lesson.lesson_type, isRequired)}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <AdminActionIconButton
            title={isExpanded ? "Hide edit" : "Edit lesson"}
            onClick={() => setIsExpanded((prev) => !prev)}
            disabled={isPending || isDeletePending}
          >
            {isExpanded ? <IconChevron expanded /> : <IconPencil />}
          </AdminActionIconButton>
          <AdminActionIconButton
            title="Delete lesson"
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
        title="Confirm lesson deletion"
        description={`This permanently removes "${lesson.title}".`}
        onCancel={() => setIsDeleteConfirmOpen(false)}
        onConfirm={() => void handleDelete()}
        isPending={isDeletePending}
      />

      {isExpanded && (
        <div className="mt-3 grid gap-3 rounded-xl border border-surface-200 bg-white/80 p-3 lg:grid-cols-[minmax(0,1fr)_120px_140px_120px]">
          <label className="space-y-1 lg:col-span-4">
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
              value={lesson.lesson_type}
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

          {isTextLesson ? (
            <div className="space-y-2 lg:col-span-4">
              <span className="text-xs uppercase tracking-[0.1em] text-ink-500">Lesson body</span>
              <RichTextComposer
                value={textBodyInput}
                onChange={(nextValue) => {
                  setTextBodyInput(nextValue);
                  const parsed = parseJsonObject(contentJson) ?? {};
                  setContentJson(JSON.stringify({ ...parsed, body: nextValue }, null, 2));
                }}
                disabled={isPending || isDeletePending}
              />
              <button
                type="button"
                onClick={() => setIsAdvancedEditorOpen((prev) => !prev)}
                className="rounded-lg border border-surface-200 bg-white px-2.5 py-1.5 text-xs font-medium text-ink-700 transition hover:bg-surface-100"
              >
                {isAdvancedEditorOpen ? "Hide advanced JSON" : "Advanced JSON"}
              </button>
              {isAdvancedEditorOpen && (
                <textarea
                  value={contentJson}
                  onChange={(event) => {
                    const next = event.target.value;
                    setContentJson(next);
                    const parsed = parseJsonObject(next);
                    if (parsed) {
                      setTextBodyInput(readTextLessonBody(parsed));
                    }
                  }}
                  className="min-h-24 w-full rounded-lg border border-surface-200 bg-white px-2.5 py-2 font-mono text-xs text-ink-900 outline-none sm:min-h-32"
                />
              )}
            </div>
          ) : isVideoLesson ? (
            <div className="space-y-2 lg:col-span-4">
              <div className="grid gap-2 lg:grid-cols-2">
                <label className="space-y-1">
                  <span className="text-xs uppercase tracking-[0.1em] text-ink-500">Download URL</span>
                  <input
                    type="url"
                    value={videoDownloadUrlInput}
                    onChange={(event) => {
                      const nextValue = event.target.value;
                      setVideoDownloadUrlInput(nextValue);
                      updateVideoContentJson(nextValue, videoDownloadLabelInput);
                    }}
                    placeholder="https://... (PDF or MP3 link)"
                    className="w-full rounded-lg border border-surface-200 bg-white px-2.5 py-2 text-sm text-ink-900 outline-none"
                  />
                </label>
                <label className="space-y-1">
                  <span className="text-xs uppercase tracking-[0.1em] text-ink-500">Download button label</span>
                  <input
                    type="text"
                    value={videoDownloadLabelInput}
                    onChange={(event) => {
                      const nextValue = event.target.value;
                      setVideoDownloadLabelInput(nextValue);
                      updateVideoContentJson(videoDownloadUrlInput, nextValue);
                    }}
                    placeholder={DEFAULT_VIDEO_DOWNLOAD_LABEL}
                    className="w-full rounded-lg border border-surface-200 bg-white px-2.5 py-2 text-sm text-ink-900 outline-none"
                  />
                </label>
              </div>
              <button
                type="button"
                onClick={() => setIsAdvancedEditorOpen((prev) => !prev)}
                className="rounded-lg border border-surface-200 bg-white px-2.5 py-1.5 text-xs font-medium text-ink-700 transition hover:bg-surface-100"
              >
                {isAdvancedEditorOpen ? "Hide advanced JSON" : "Advanced JSON"}
              </button>
              {isAdvancedEditorOpen && (
                <textarea
                  value={contentJson}
                  onChange={(event) => {
                    const next = event.target.value;
                    setContentJson(next);
                    const parsed = parseJsonObject(next);
                    if (parsed) {
                      setVideoDownloadUrlInput(readVideoDownloadUrl(parsed));
                      setVideoDownloadLabelInput(readVideoDownloadLabel(parsed));
                    }
                  }}
                  className="min-h-24 w-full rounded-lg border border-surface-200 bg-white px-2.5 py-2 font-mono text-xs text-ink-900 outline-none sm:min-h-32"
                />
              )}
            </div>
          ) : (
            <label className="space-y-1 lg:col-span-4">
              <span className="text-xs uppercase tracking-[0.1em] text-ink-500">Content JSON</span>
              <textarea
                value={contentJson}
                onChange={(event) => setContentJson(event.target.value)}
                className="min-h-24 w-full rounded-lg border border-surface-200 bg-white px-2.5 py-2 font-mono text-xs text-ink-900 outline-none sm:min-h-32"
              />
            </label>
          )}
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

function toCreatePayload(state: CreateFormState): InternalAdminLessonCreateRequest | null {
  const sectionId = state.section_id.trim();
  const title = state.title.trim();
  const rawOrder = state.order_index.trim();
  const orderIndex = rawOrder ? Number.parseInt(rawOrder, 10) : null;
  const content = parseJsonObject(state.content_json);

  if (!sectionId || !title || !content) {
    return null;
  }
  if (orderIndex !== null && (!Number.isFinite(orderIndex) || orderIndex <= 0)) {
    return null;
  }

  return {
    section_id: sectionId,
    title,
    lesson_type: state.lesson_type,
    content,
    is_required: state.is_required,
    ...(orderIndex !== null ? { order_index: orderIndex } : {})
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

function applyVideoDownloadFields(
  content: Record<string, unknown>,
  rawDownloadUrl: string,
  rawDownloadLabel: string
): Record<string, unknown> {
  const next = { ...content };
  const downloadUrl = rawDownloadUrl.trim();
  const downloadLabel = rawDownloadLabel.trim();

  if (!downloadUrl) {
    delete next.download_url;
    delete next.download_label;
    return next;
  }

  next.download_url = downloadUrl;
  if (downloadLabel) {
    next.download_label = downloadLabel;
  } else {
    delete next.download_label;
  }
  return next;
}

function templateForLessonType(lessonType: InternalAdminLessonType): Record<string, unknown> {
  if (lessonType === "video") {
    return {
      embed_url: VIDEO_DRAFT_PLACEHOLDER_URL
    };
  }
  if (lessonType === "quiz") {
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
  return {
    body: "<p>Lesson content</p>"
  };
}

function buildLessonsUrl(
  page: number,
  pageSize: number,
  query: string | null,
  sectionId: string | null,
  courseId: string | null,
  lessonType: InternalAdminLessonType | null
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
  if (lessonType) {
    searchParams.set("lesson_type", lessonType);
  }

  return `/api/admin/lessons?${searchParams.toString()}`;
}
