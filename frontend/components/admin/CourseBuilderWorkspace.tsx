"use client";

import Link from "next/link";
import { FormEvent, useMemo, useState } from "react";

import { AdminCrudMeta, AdminCrudPager, AdminRowsPerPage } from "@/components/admin/AdminCrudLayout";
import type {
  InternalAdminLessonCreateRequest,
  InternalAdminLessonRead,
  InternalAdminLessonType,
  InternalAdminLessonsRead,
  InternalAdminLessonUpdateRequest,
  InternalAdminQuizCreateRequest,
  InternalAdminQuizRead,
  InternalAdminQuizzesRead,
  InternalAdminQuizUpdateRequest,
  InternalAdminSectionCreateRequest,
  InternalAdminSectionRead,
  InternalAdminSectionsRead,
  InternalAdminSectionUpdateRequest
} from "@/lib/types";

const PAGE_SIZE_OPTIONS = [10, 20, 50] as const;
const LESSON_TYPE_OPTIONS: readonly InternalAdminLessonType[] = ["video", "text"];

type BuilderTab = "sections" | "lessons" | "quizzes";

type CourseBuilderWorkspaceProps = {
  courseId: string;
  courseTitle: string | null;
  initialTab: BuilderTab;
  initialSections: InternalAdminSectionsRead;
  initialLessons: InternalAdminLessonsRead;
  initialQuizzes: InternalAdminQuizzesRead;
};

type SectionCreateForm = {
  title: string;
  order_index: string;
};

type LessonCreateForm = {
  title: string;
  lesson_type: InternalAdminLessonType;
  order_index: string;
  is_required: boolean;
  content_json: string;
};

type QuizCreateForm = {
  title: string;
  order_index: string;
  is_required: boolean;
  content_json: string;
};

export function CourseBuilderWorkspace({
  courseId,
  courseTitle,
  initialTab,
  initialSections,
  initialLessons,
  initialQuizzes
}: CourseBuilderWorkspaceProps) {
  const [activeTab, setActiveTab] = useState<BuilderTab>(initialTab);

  const [sectionsData, setSectionsData] = useState(initialSections);
  const [lessonsData, setLessonsData] = useState(initialLessons);
  const [quizzesData, setQuizzesData] = useState(initialQuizzes);

  const [selectedSectionId, setSelectedSectionId] = useState(
    initialSections.sections[0]?.id ?? initialLessons.section_id ?? initialQuizzes.section_id ?? ""
  );

  const [sectionsQueryInput, setSectionsQueryInput] = useState(initialSections.query ?? "");
  const [lessonsQueryInput, setLessonsQueryInput] = useState(initialLessons.query ?? "");
  const [quizzesQueryInput, setQuizzesQueryInput] = useState(initialQuizzes.query ?? "");

  const [lessonsSectionFilter, setLessonsSectionFilter] = useState(initialLessons.section_id ?? "");
  const [quizzesSectionFilter, setQuizzesSectionFilter] = useState(initialQuizzes.section_id ?? "");

  const [sectionsPending, setSectionsPending] = useState(false);
  const [lessonsPending, setLessonsPending] = useState(false);
  const [quizzesPending, setQuizzesPending] = useState(false);

  const [sectionsError, setSectionsError] = useState<string | null>(null);
  const [lessonsError, setLessonsError] = useState<string | null>(null);
  const [quizzesError, setQuizzesError] = useState<string | null>(null);

  const [sectionCreate, setSectionCreate] = useState<SectionCreateForm>({ title: "", order_index: "1" });
  const [sectionCreatePending, setSectionCreatePending] = useState(false);
  const [sectionCreateMessage, setSectionCreateMessage] = useState<string | null>(null);

  const [lessonCreate, setLessonCreate] = useState<LessonCreateForm>({
    title: "",
    lesson_type: "text",
    order_index: "1",
    is_required: true,
    content_json: JSON.stringify(defaultLessonTemplate("text"), null, 2)
  });
  const [lessonCreatePending, setLessonCreatePending] = useState(false);
  const [lessonCreateMessage, setLessonCreateMessage] = useState<string | null>(null);

  const [quizCreate, setQuizCreate] = useState<QuizCreateForm>({
    title: "",
    order_index: "1",
    is_required: true,
    content_json: JSON.stringify(defaultQuizTemplate(), null, 2)
  });
  const [quizCreatePending, setQuizCreatePending] = useState(false);
  const [quizCreateMessage, setQuizCreateMessage] = useState<string | null>(null);

  const sectionOptions = sectionsData.sections;
  const hasSections = sectionOptions.length > 0;

  const currentCourseLabel = courseTitle?.trim() || `Course ${courseId.slice(0, 8)}`;

  const sectionsSummary = useMemo(() => {
    const query = sectionsData.query?.trim();
    return `${sectionsData.total_items} sections${query ? ` - query "${query}"` : ""}`;
  }, [sectionsData]);

  const lessonsSummary = useMemo(() => {
    const pieces = [`${lessonsData.total_items} lessons`];
    if (lessonsData.query) {
      pieces.push(`query "${lessonsData.query}"`);
    }
    if (lessonsData.section_id) {
      pieces.push(`section ${lessonsData.section_id.slice(0, 8)}`);
    }
    return pieces.join(" - ");
  }, [lessonsData]);

  const quizzesSummary = useMemo(() => {
    const pieces = [`${quizzesData.total_items} quizzes`];
    if (quizzesData.query) {
      pieces.push(`query "${quizzesData.query}"`);
    }
    if (quizzesData.section_id) {
      pieces.push(`section ${quizzesData.section_id.slice(0, 8)}`);
    }
    return pieces.join(" - ");
  }, [quizzesData]);

  async function loadSections(options?: {
    page?: number;
    pageSize?: number;
    query?: string | null;
  }): Promise<InternalAdminSectionsRead | null> {
    const page = options?.page ?? sectionsData.page;
    const pageSize = options?.pageSize ?? sectionsData.page_size;
    const query = options?.query ?? sectionsData.query ?? null;

    setSectionsPending(true);
    setSectionsError(null);
    try {
      const response = await fetch(buildSectionsUrl(courseId, page, pageSize, query), {
        method: "GET"
      });
      const body = (await response.json()) as InternalAdminSectionsRead & { detail?: string };
      if (!response.ok) {
        setSectionsError(body.detail ?? "Unable to load sections.");
        return null;
      }
      setSectionsData(body);
      setSectionsQueryInput(body.query ?? "");

      const hasCurrentSelection = body.sections.some((section) => section.id === selectedSectionId);
      if (!hasCurrentSelection) {
        const nextId = body.sections[0]?.id ?? "";
        setSelectedSectionId(nextId);
      }

      return body;
    } catch {
      setSectionsError("Unable to load sections right now.");
      return null;
    } finally {
      setSectionsPending(false);
    }
  }

  async function loadLessons(options?: {
    page?: number;
    pageSize?: number;
    query?: string | null;
    sectionId?: string | null;
  }): Promise<InternalAdminLessonsRead | null> {
    const page = options?.page ?? lessonsData.page;
    const pageSize = options?.pageSize ?? lessonsData.page_size;
    const query = options?.query ?? lessonsData.query ?? null;
    const sectionId = options?.sectionId ?? lessonsData.section_id ?? null;

    setLessonsPending(true);
    setLessonsError(null);
    try {
      const response = await fetch(buildLessonsUrl(courseId, page, pageSize, query, sectionId), {
        method: "GET"
      });
      const body = (await response.json()) as InternalAdminLessonsRead & { detail?: string };
      if (!response.ok) {
        setLessonsError(body.detail ?? "Unable to load lessons.");
        return null;
      }
      setLessonsData(body);
      setLessonsQueryInput(body.query ?? "");
      setLessonsSectionFilter(body.section_id ?? "");
      return body;
    } catch {
      setLessonsError("Unable to load lessons right now.");
      return null;
    } finally {
      setLessonsPending(false);
    }
  }

  async function loadQuizzes(options?: {
    page?: number;
    pageSize?: number;
    query?: string | null;
    sectionId?: string | null;
  }): Promise<InternalAdminQuizzesRead | null> {
    const page = options?.page ?? quizzesData.page;
    const pageSize = options?.pageSize ?? quizzesData.page_size;
    const query = options?.query ?? quizzesData.query ?? null;
    const sectionId = options?.sectionId ?? quizzesData.section_id ?? null;

    setQuizzesPending(true);
    setQuizzesError(null);
    try {
      const response = await fetch(buildQuizzesUrl(courseId, page, pageSize, query, sectionId), {
        method: "GET"
      });
      const body = (await response.json()) as InternalAdminQuizzesRead & { detail?: string };
      if (!response.ok) {
        setQuizzesError(body.detail ?? "Unable to load quizzes.");
        return null;
      }
      setQuizzesData(body);
      setQuizzesQueryInput(body.query ?? "");
      setQuizzesSectionFilter(body.section_id ?? "");
      return body;
    } catch {
      setQuizzesError("Unable to load quizzes right now.");
      return null;
    } finally {
      setQuizzesPending(false);
    }
  }

  async function handleCreateSection(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSectionCreatePending(true);
    setSectionCreateMessage(null);
    setSectionsError(null);

    const payload = toSectionCreatePayload(courseId, sectionCreate);
    if (!payload) {
      setSectionsError("Title and a valid order are required.");
      setSectionCreatePending(false);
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
        setSectionsError(body.detail ?? "Unable to create section.");
        return;
      }

      setSectionCreate({ title: "", order_index: "1" });
      setSelectedSectionId(body.id);
      setSectionCreateMessage("Section created.");

      await loadSections({ page: 1, pageSize: sectionsData.page_size, query: sectionsData.query ?? null });
      await Promise.all([
        loadLessons({ page: 1, pageSize: lessonsData.page_size, query: lessonsData.query ?? null, sectionId: body.id }),
        loadQuizzes({ page: 1, pageSize: quizzesData.page_size, query: quizzesData.query ?? null, sectionId: body.id })
      ]);
    } catch {
      setSectionsError("Unable to create section right now.");
    } finally {
      setSectionCreatePending(false);
    }
  }

  async function handleCreateLesson(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setLessonCreatePending(true);
    setLessonCreateMessage(null);
    setLessonsError(null);

    if (!selectedSectionId) {
      setLessonsError("Create a section first.");
      setLessonCreatePending(false);
      return;
    }

    const payload = toLessonCreatePayload(selectedSectionId, lessonCreate);
    if (!payload) {
      setLessonsError("Title, order, and valid content JSON are required.");
      setLessonCreatePending(false);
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
        setLessonsError(body.detail ?? "Unable to create lesson.");
        return;
      }

      setLessonCreate({
        title: "",
        lesson_type: lessonCreate.lesson_type,
        order_index: "1",
        is_required: true,
        content_json: JSON.stringify(defaultLessonTemplate(lessonCreate.lesson_type), null, 2)
      });
      setLessonCreateMessage("Lesson created.");

      await loadLessons({
        page: 1,
        pageSize: lessonsData.page_size,
        query: lessonsData.query ?? null,
        sectionId: lessonsSectionFilter || selectedSectionId
      });
    } catch {
      setLessonsError("Unable to create lesson right now.");
    } finally {
      setLessonCreatePending(false);
    }
  }

  async function handleCreateQuiz(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setQuizCreatePending(true);
    setQuizCreateMessage(null);
    setQuizzesError(null);

    if (!selectedSectionId) {
      setQuizzesError("Create a section first.");
      setQuizCreatePending(false);
      return;
    }

    const payload = toQuizCreatePayload(selectedSectionId, quizCreate);
    if (!payload) {
      setQuizzesError("Title, order, and valid quiz JSON are required.");
      setQuizCreatePending(false);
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
        setQuizzesError(body.detail ?? "Unable to create quiz.");
        return;
      }

      setQuizCreate({
        title: "",
        order_index: "1",
        is_required: true,
        content_json: JSON.stringify(defaultQuizTemplate(), null, 2)
      });
      setQuizCreateMessage("Quiz created.");

      await loadQuizzes({
        page: 1,
        pageSize: quizzesData.page_size,
        query: quizzesData.query ?? null,
        sectionId: quizzesSectionFilter || selectedSectionId
      });
    } catch {
      setQuizzesError("Unable to create quiz right now.");
    } finally {
      setQuizCreatePending(false);
    }
  }

  function handleSectionContextChange(sectionId: string) {
    setSelectedSectionId(sectionId);
    setLessonsSectionFilter(sectionId);
    setQuizzesSectionFilter(sectionId);
  }

  return (
    <div className="space-y-4">
      <section className="rounded-2xl border border-white/70 bg-white/90 p-4 shadow-soft backdrop-blur">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-xs uppercase tracking-[0.12em] text-ink-500">Course builder</p>
            <h2 className="text-2xl font-semibold text-ink-900">{currentCourseLabel}</h2>
            <p className="text-sm text-ink-500">Course ID: {courseId}</p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Link
              href="/admin/courses"
              className="inline-flex items-center rounded-xl border border-surface-200 bg-white px-3 py-2 text-sm font-medium text-ink-700 transition hover:bg-surface-100"
            >
              Back to courses
            </Link>
            <Link
              href={`/admin/sections?course_id=${encodeURIComponent(courseId)}`}
              className="inline-flex items-center rounded-xl border border-surface-200 bg-white px-3 py-2 text-sm font-medium text-ink-700 transition hover:bg-surface-100"
            >
              Full sections view
            </Link>
          </div>
        </div>
      </section>

      <section className="rounded-2xl border border-white/70 bg-white/85 p-4 shadow-soft backdrop-blur">
        <div className="grid gap-3 md:grid-cols-3">
          <button
            type="button"
            onClick={() => setActiveTab("sections")}
            className={tabButtonClass(activeTab === "sections")}
          >
            1. Sections / modules
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("lessons")}
            className={tabButtonClass(activeTab === "lessons")}
            disabled={!hasSections}
          >
            2. Lessons
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("quizzes")}
            className={tabButtonClass(activeTab === "quizzes")}
            disabled={!hasSections}
          >
            3. Quizzes
          </button>
        </div>

        <div className="mt-3 grid gap-3 md:grid-cols-[240px_minmax(0,1fr)]">
          <label className="space-y-1">
            <span className="text-xs uppercase tracking-[0.1em] text-ink-500">Active section context</span>
            <select
              value={selectedSectionId}
              onChange={(event) => handleSectionContextChange(event.target.value)}
              className="w-full rounded-xl border border-surface-200 bg-white px-3 py-2 text-sm text-ink-900 outline-none"
              disabled={!hasSections}
            >
              {!hasSections && <option value="">No sections yet</option>}
              {sectionOptions.map((section) => (
                <option key={section.id} value={section.id}>
                  {section.order_index}. {section.title}
                </option>
              ))}
            </select>
          </label>

          <div className="rounded-xl border border-surface-200 bg-surface-50 px-3 py-2 text-sm text-ink-600">
            Build flow: create course - add sections - attach lessons and quizzes to each section. Keep sequence
            numbers stable to match learner navigation.
          </div>
        </div>
      </section>

      {activeTab === "sections" && (
        <section className="space-y-3 rounded-2xl border border-white/70 bg-white/85 p-4 shadow-soft backdrop-blur">
          <h3 className="text-lg font-semibold text-ink-900">Sections</h3>

          <form className="grid gap-3 md:grid-cols-[minmax(0,1fr)_140px_auto]" onSubmit={handleCreateSection}>
            <input
              type="text"
              value={sectionCreate.title}
              onChange={(event) => setSectionCreate((prev) => ({ ...prev, title: event.target.value }))}
              placeholder="New section title"
              className="w-full rounded-xl border border-surface-200 bg-white px-3 py-2 text-sm text-ink-900 outline-none"
              required
            />
            <input
              type="number"
              min={1}
              value={sectionCreate.order_index}
              onChange={(event) => setSectionCreate((prev) => ({ ...prev, order_index: event.target.value }))}
              placeholder="Order"
              className="w-full rounded-xl border border-surface-200 bg-white px-3 py-2 text-sm text-ink-900 outline-none"
              required
            />
            <button
              type="submit"
              disabled={sectionCreatePending}
              className="inline-flex items-center justify-center rounded-xl bg-aya-gradient px-4 py-2 text-sm font-semibold text-white shadow-float disabled:cursor-not-allowed disabled:opacity-70"
            >
              {sectionCreatePending ? "Creating..." : "Create section"}
            </button>
          </form>

          <div className="flex flex-wrap items-center gap-2">
            <form
              className="flex w-full flex-col gap-2 sm:flex-row sm:items-center lg:max-w-xl"
              onSubmit={(event) => {
                event.preventDefault();
                void loadSections({
                  page: 1,
                  pageSize: sectionsData.page_size,
                  query: sectionsQueryInput.trim() || null
                });
              }}
            >
              <input
                type="search"
                value={sectionsQueryInput}
                onChange={(event) => setSectionsQueryInput(event.target.value)}
                placeholder="Search section title"
                className="w-full rounded-xl border border-surface-200 bg-white px-3 py-2 text-sm text-ink-900 outline-none"
              />
              <button
                type="submit"
                disabled={sectionsPending}
                className="rounded-xl border border-surface-200 bg-white px-3 py-2 text-sm font-medium text-ink-700"
              >
                Search
              </button>
            </form>

            <AdminRowsPerPage
              value={sectionsData.page_size}
              options={PAGE_SIZE_OPTIONS}
              onChange={(value) => {
                void loadSections({
                  page: 1,
                  pageSize: value,
                  query: sectionsData.query ?? null
                });
              }}
            />
          </div>

          <AdminCrudMeta summary={sectionsSummary} page={sectionsData.page} totalPages={sectionsData.total_pages} />
          {sectionCreateMessage && <p className="text-sm text-brand-700">{sectionCreateMessage}</p>}
          {sectionsError && <p className="text-sm text-rose-700">{sectionsError}</p>}

          <div className="space-y-3">
            {sectionsData.sections.length === 0 && !sectionsPending && (
              <p className="rounded-xl border border-surface-200 bg-surface-50 px-3 py-2 text-sm text-ink-500">
                No sections yet. Create the first module to unlock lessons and quizzes.
              </p>
            )}

            {sectionsData.sections.map((section) => (
              <SectionRow
                key={section.id}
                section={section}
                isFocused={selectedSectionId === section.id}
                onFocus={() => handleSectionContextChange(section.id)}
                onUpdated={() =>
                  void loadSections({
                    page: sectionsData.page,
                    pageSize: sectionsData.page_size,
                    query: sectionsData.query ?? null
                  })
                }
                onDeleted={() => {
                  void Promise.all([
                    loadSections({
                      page: sectionsData.page,
                      pageSize: sectionsData.page_size,
                      query: sectionsData.query ?? null
                    }),
                    loadLessons({
                      page: 1,
                      pageSize: lessonsData.page_size,
                      query: lessonsData.query ?? null,
                      sectionId: lessonsSectionFilter || null
                    }),
                    loadQuizzes({
                      page: 1,
                      pageSize: quizzesData.page_size,
                      query: quizzesData.query ?? null,
                      sectionId: quizzesSectionFilter || null
                    })
                  ]);
                }}
              />
            ))}
          </div>

          <AdminCrudPager
            page={sectionsData.page}
            totalPages={sectionsData.total_pages}
            isPending={sectionsPending}
            onPrevious={() =>
              void loadSections({
                page: sectionsData.page - 1,
                pageSize: sectionsData.page_size,
                query: sectionsData.query ?? null
              })
            }
            onNext={() =>
              void loadSections({
                page: sectionsData.page + 1,
                pageSize: sectionsData.page_size,
                query: sectionsData.query ?? null
              })
            }
          />
        </section>
      )}

      {activeTab === "lessons" && (
        <section className="space-y-3 rounded-2xl border border-white/70 bg-white/85 p-4 shadow-soft backdrop-blur">
          <h3 className="text-lg font-semibold text-ink-900">Lessons</h3>

          {!hasSections && (
            <p className="rounded-xl border border-surface-200 bg-surface-50 px-3 py-2 text-sm text-ink-500">
              Create at least one section first.
            </p>
          )}

          <form className="grid gap-3 md:grid-cols-2" onSubmit={handleCreateLesson}>
            <input
              type="text"
              value={lessonCreate.title}
              onChange={(event) => setLessonCreate((prev) => ({ ...prev, title: event.target.value }))}
              placeholder="Lesson title"
              className="w-full rounded-xl border border-surface-200 bg-white px-3 py-2 text-sm text-ink-900 outline-none"
              required
              disabled={!hasSections}
            />
            <input
              type="number"
              min={1}
              value={lessonCreate.order_index}
              onChange={(event) => setLessonCreate((prev) => ({ ...prev, order_index: event.target.value }))}
              placeholder="Order"
              className="w-full rounded-xl border border-surface-200 bg-white px-3 py-2 text-sm text-ink-900 outline-none"
              required
              disabled={!hasSections}
            />

            <select
              value={lessonCreate.lesson_type}
              onChange={(event) => {
                const nextType = event.target.value as InternalAdminLessonType;
                setLessonCreate((prev) => ({
                  ...prev,
                  lesson_type: nextType,
                  content_json: JSON.stringify(defaultLessonTemplate(nextType), null, 2)
                }));
              }}
              className="w-full rounded-xl border border-surface-200 bg-white px-3 py-2 text-sm text-ink-900 outline-none"
              disabled={!hasSections}
            >
              {LESSON_TYPE_OPTIONS.map((type) => (
                <option key={type} value={type}>
                  {type}
                </option>
              ))}
            </select>

            <label className="flex items-center gap-2 rounded-xl border border-surface-200 bg-surface-50 px-3 py-2 text-sm text-ink-700">
              <input
                type="checkbox"
                checked={lessonCreate.is_required}
                onChange={(event) => setLessonCreate((prev) => ({ ...prev, is_required: event.target.checked }))}
                className="h-4 w-4 rounded border-surface-300"
                disabled={!hasSections}
              />
              Required lesson
            </label>

            <label className="md:col-span-2 space-y-1">
              <span className="text-xs uppercase tracking-[0.1em] text-ink-500">Content JSON</span>
              <textarea
                value={lessonCreate.content_json}
                onChange={(event) => setLessonCreate((prev) => ({ ...prev, content_json: event.target.value }))}
                className="min-h-24 w-full rounded-xl border border-surface-200 bg-white px-3 py-2 font-mono text-xs text-ink-900 outline-none sm:min-h-28"
                disabled={!hasSections}
              />
            </label>

            <div className="md:col-span-2">
              <button
                type="submit"
                disabled={!hasSections || lessonCreatePending}
                className="inline-flex items-center rounded-xl bg-aya-gradient px-4 py-2 text-sm font-semibold text-white shadow-float disabled:cursor-not-allowed disabled:opacity-70"
              >
                {lessonCreatePending ? "Creating..." : "Create lesson"}
              </button>
            </div>
          </form>

          <div className="grid gap-2 md:grid-cols-[minmax(0,1fr)_220px_auto]">
            <form
              className="flex gap-2"
              onSubmit={(event) => {
                event.preventDefault();
                void loadLessons({
                  page: 1,
                  pageSize: lessonsData.page_size,
                  query: lessonsQueryInput.trim() || null,
                  sectionId: lessonsSectionFilter || null
                });
              }}
            >
              <input
                type="search"
                value={lessonsQueryInput}
                onChange={(event) => setLessonsQueryInput(event.target.value)}
                placeholder="Search lesson title"
                className="w-full rounded-xl border border-surface-200 bg-white px-3 py-2 text-sm text-ink-900 outline-none"
              />
              <button
                type="submit"
                disabled={lessonsPending}
                className="rounded-xl border border-surface-200 bg-white px-3 py-2 text-sm font-medium text-ink-700"
              >
                Search
              </button>
            </form>

            <select
              value={lessonsSectionFilter}
              onChange={(event) => {
                const value = event.target.value;
                setLessonsSectionFilter(value);
                void loadLessons({
                  page: 1,
                  pageSize: lessonsData.page_size,
                  query: lessonsData.query ?? null,
                  sectionId: value || null
                });
              }}
              className="rounded-xl border border-surface-200 bg-white px-3 py-2 text-sm text-ink-900 outline-none"
            >
              <option value="">All sections</option>
              {sectionOptions.map((section) => (
                <option key={section.id} value={section.id}>
                  {section.order_index}. {section.title}
                </option>
              ))}
            </select>

            <AdminRowsPerPage
              value={lessonsData.page_size}
              options={PAGE_SIZE_OPTIONS}
              onChange={(value) =>
                void loadLessons({
                  page: 1,
                  pageSize: value,
                  query: lessonsData.query ?? null,
                  sectionId: lessonsSectionFilter || null
                })
              }
            />
          </div>

          <AdminCrudMeta summary={lessonsSummary} page={lessonsData.page} totalPages={lessonsData.total_pages} />
          {lessonCreateMessage && <p className="text-sm text-brand-700">{lessonCreateMessage}</p>}
          {lessonsError && <p className="text-sm text-rose-700">{lessonsError}</p>}

          <div className="space-y-3">
            {lessonsData.lessons.length === 0 && !lessonsPending && (
              <p className="rounded-xl border border-surface-200 bg-surface-50 px-3 py-2 text-sm text-ink-500">
                No lessons found for this filter.
              </p>
            )}

            {lessonsData.lessons.map((lesson) => (
              <LessonRow
                key={lesson.id}
                lesson={lesson}
                onRefresh={() =>
                  void loadLessons({
                    page: lessonsData.page,
                    pageSize: lessonsData.page_size,
                    query: lessonsData.query ?? null,
                    sectionId: lessonsSectionFilter || null
                  })
                }
              />
            ))}
          </div>

          <AdminCrudPager
            page={lessonsData.page}
            totalPages={lessonsData.total_pages}
            isPending={lessonsPending}
            onPrevious={() =>
              void loadLessons({
                page: lessonsData.page - 1,
                pageSize: lessonsData.page_size,
                query: lessonsData.query ?? null,
                sectionId: lessonsSectionFilter || null
              })
            }
            onNext={() =>
              void loadLessons({
                page: lessonsData.page + 1,
                pageSize: lessonsData.page_size,
                query: lessonsData.query ?? null,
                sectionId: lessonsSectionFilter || null
              })
            }
          />
        </section>
      )}

      {activeTab === "quizzes" && (
        <section className="space-y-3 rounded-2xl border border-white/70 bg-white/85 p-4 shadow-soft backdrop-blur">
          <h3 className="text-lg font-semibold text-ink-900">Quizzes</h3>

          {!hasSections && (
            <p className="rounded-xl border border-surface-200 bg-surface-50 px-3 py-2 text-sm text-ink-500">
              Create at least one section first.
            </p>
          )}

          <form className="grid gap-3 md:grid-cols-2" onSubmit={handleCreateQuiz}>
            <input
              type="text"
              value={quizCreate.title}
              onChange={(event) => setQuizCreate((prev) => ({ ...prev, title: event.target.value }))}
              placeholder="Quiz title"
              className="w-full rounded-xl border border-surface-200 bg-white px-3 py-2 text-sm text-ink-900 outline-none"
              required
              disabled={!hasSections}
            />
            <input
              type="number"
              min={1}
              value={quizCreate.order_index}
              onChange={(event) => setQuizCreate((prev) => ({ ...prev, order_index: event.target.value }))}
              placeholder="Order"
              className="w-full rounded-xl border border-surface-200 bg-white px-3 py-2 text-sm text-ink-900 outline-none"
              required
              disabled={!hasSections}
            />

            <label className="flex items-center gap-2 rounded-xl border border-surface-200 bg-surface-50 px-3 py-2 text-sm text-ink-700">
              <input
                type="checkbox"
                checked={quizCreate.is_required}
                onChange={(event) => setQuizCreate((prev) => ({ ...prev, is_required: event.target.checked }))}
                className="h-4 w-4 rounded border-surface-300"
                disabled={!hasSections}
              />
              Required quiz
            </label>

            <div />

            <label className="md:col-span-2 space-y-1">
              <span className="text-xs uppercase tracking-[0.1em] text-ink-500">Quiz JSON</span>
              <textarea
                value={quizCreate.content_json}
                onChange={(event) => setQuizCreate((prev) => ({ ...prev, content_json: event.target.value }))}
                className="min-h-24 w-full rounded-xl border border-surface-200 bg-white px-3 py-2 font-mono text-xs text-ink-900 outline-none sm:min-h-28"
                disabled={!hasSections}
              />
            </label>

            <div className="md:col-span-2">
              <button
                type="submit"
                disabled={!hasSections || quizCreatePending}
                className="inline-flex items-center rounded-xl bg-aya-gradient px-4 py-2 text-sm font-semibold text-white shadow-float disabled:cursor-not-allowed disabled:opacity-70"
              >
                {quizCreatePending ? "Creating..." : "Create quiz"}
              </button>
            </div>
          </form>

          <div className="grid gap-2 md:grid-cols-[minmax(0,1fr)_220px_auto]">
            <form
              className="flex gap-2"
              onSubmit={(event) => {
                event.preventDefault();
                void loadQuizzes({
                  page: 1,
                  pageSize: quizzesData.page_size,
                  query: quizzesQueryInput.trim() || null,
                  sectionId: quizzesSectionFilter || null
                });
              }}
            >
              <input
                type="search"
                value={quizzesQueryInput}
                onChange={(event) => setQuizzesQueryInput(event.target.value)}
                placeholder="Search quiz title"
                className="w-full rounded-xl border border-surface-200 bg-white px-3 py-2 text-sm text-ink-900 outline-none"
              />
              <button
                type="submit"
                disabled={quizzesPending}
                className="rounded-xl border border-surface-200 bg-white px-3 py-2 text-sm font-medium text-ink-700"
              >
                Search
              </button>
            </form>

            <select
              value={quizzesSectionFilter}
              onChange={(event) => {
                const value = event.target.value;
                setQuizzesSectionFilter(value);
                void loadQuizzes({
                  page: 1,
                  pageSize: quizzesData.page_size,
                  query: quizzesData.query ?? null,
                  sectionId: value || null
                });
              }}
              className="rounded-xl border border-surface-200 bg-white px-3 py-2 text-sm text-ink-900 outline-none"
            >
              <option value="">All sections</option>
              {sectionOptions.map((section) => (
                <option key={section.id} value={section.id}>
                  {section.order_index}. {section.title}
                </option>
              ))}
            </select>

            <AdminRowsPerPage
              value={quizzesData.page_size}
              options={PAGE_SIZE_OPTIONS}
              onChange={(value) =>
                void loadQuizzes({
                  page: 1,
                  pageSize: value,
                  query: quizzesData.query ?? null,
                  sectionId: quizzesSectionFilter || null
                })
              }
            />
          </div>

          <AdminCrudMeta summary={quizzesSummary} page={quizzesData.page} totalPages={quizzesData.total_pages} />
          {quizCreateMessage && <p className="text-sm text-brand-700">{quizCreateMessage}</p>}
          {quizzesError && <p className="text-sm text-rose-700">{quizzesError}</p>}

          <div className="space-y-3">
            {quizzesData.quizzes.length === 0 && !quizzesPending && (
              <p className="rounded-xl border border-surface-200 bg-surface-50 px-3 py-2 text-sm text-ink-500">
                No quizzes found for this filter.
              </p>
            )}

            {quizzesData.quizzes.map((quiz) => (
              <QuizRow
                key={quiz.id}
                quiz={quiz}
                onRefresh={() =>
                  void loadQuizzes({
                    page: quizzesData.page,
                    pageSize: quizzesData.page_size,
                    query: quizzesData.query ?? null,
                    sectionId: quizzesSectionFilter || null
                  })
                }
              />
            ))}
          </div>

          <AdminCrudPager
            page={quizzesData.page}
            totalPages={quizzesData.total_pages}
            isPending={quizzesPending}
            onPrevious={() =>
              void loadQuizzes({
                page: quizzesData.page - 1,
                pageSize: quizzesData.page_size,
                query: quizzesData.query ?? null,
                sectionId: quizzesSectionFilter || null
              })
            }
            onNext={() =>
              void loadQuizzes({
                page: quizzesData.page + 1,
                pageSize: quizzesData.page_size,
                query: quizzesData.query ?? null,
                sectionId: quizzesSectionFilter || null
              })
            }
          />
        </section>
      )}
    </div>
  );
}

type SectionRowProps = {
  section: InternalAdminSectionRead;
  isFocused: boolean;
  onFocus: () => void;
  onUpdated: () => Promise<void> | void;
  onDeleted: () => Promise<void> | void;
};

function SectionRow({ section, isFocused, onFocus, onUpdated, onDeleted }: SectionRowProps) {
  const [title, setTitle] = useState(section.title);
  const [orderIndex, setOrderIndex] = useState(String(section.order_index));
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
    if (!cleanTitle || !Number.isFinite(parsedOrder) || parsedOrder <= 0) {
      setError("Title and valid order are required.");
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
      setSuccess("No changes.");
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

      setTitle(body.title);
      setOrderIndex(String(body.order_index));
      setSuccess("Saved.");
      await onUpdated();
    } catch {
      setError("Unable to update section right now.");
    } finally {
      setIsPending(false);
    }
  }

  async function handleDelete() {
    const confirmed = window.confirm(`Delete section "${section.title}" and all related content?`);
    if (!confirmed) {
      return;
    }

    setIsDeletePending(true);
    setError(null);
    setSuccess(null);
    try {
      const response = await fetch(`/api/admin/sections/${section.id}`, { method: "DELETE" });
      if (!response.ok) {
        const body = (await response.json().catch(() => null)) as { detail?: string } | null;
        setError(body?.detail ?? "Unable to delete section.");
        return;
      }
      await onDeleted();
    } catch {
      setError("Unable to delete section right now.");
    } finally {
      setIsDeletePending(false);
    }
  }

  return (
    <form
      className="grid gap-3 rounded-xl border border-surface-200 bg-surface-50 p-3 md:grid-cols-[minmax(0,1fr)_120px_auto]"
      onSubmit={handleSave}
    >
      <div className="space-y-1">
        <input
          type="text"
          value={title}
          onChange={(event) => setTitle(event.target.value)}
          className="w-full rounded-lg border border-surface-200 bg-white px-2.5 py-2 text-sm text-ink-900 outline-none"
          required
        />
        <p className="truncate text-xs text-ink-500">Section ID: {section.id}</p>
      </div>

      <input
        type="number"
        min={1}
        value={orderIndex}
        onChange={(event) => setOrderIndex(event.target.value)}
        className="w-full rounded-lg border border-surface-200 bg-white px-2.5 py-2 text-sm text-ink-900 outline-none"
        required
      />

      <div className="grid gap-2 sm:grid-cols-3">
        <button
          type="button"
          onClick={onFocus}
          className={`rounded-lg border px-3 py-2 text-sm font-medium transition ${
            isFocused
              ? "border-brand-300 bg-brand-100 text-brand-700"
              : "border-surface-200 bg-white text-ink-700 hover:bg-surface-100"
          }`}
        >
          {isFocused ? "In context" : "Focus"}
        </button>
        <button
          type="submit"
          disabled={isPending || isDeletePending}
          className="rounded-lg border border-brand-300 bg-brand-100 px-3 py-2 text-sm font-medium text-brand-700 transition hover:bg-brand-50 disabled:cursor-not-allowed disabled:opacity-70"
        >
          {isPending ? "Remembering..." : "Save"}
        </button>
        <button
          type="button"
          onClick={() => void handleDelete()}
          disabled={isPending || isDeletePending}
          className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-sm font-medium text-rose-700 transition hover:bg-rose-100 disabled:cursor-not-allowed disabled:opacity-70"
        >
          {isDeletePending ? "Deleting..." : "Delete"}
        </button>
      </div>

      {(error || success) && (
        <div className="md:col-span-3">
          {error && <p className="text-xs text-rose-700">{error}</p>}
          {success && <p className="text-xs text-brand-700">{success}</p>}
        </div>
      )}
    </form>
  );
}

type LessonRowProps = {
  lesson: InternalAdminLessonRead;
  onRefresh: () => Promise<void> | void;
};

function LessonRow({ lesson, onRefresh }: LessonRowProps) {
  const [title, setTitle] = useState(lesson.title);
  const [orderIndex, setOrderIndex] = useState(String(lesson.order_index));
  const [isRequired, setIsRequired] = useState(lesson.is_required);
  const [contentJson, setContentJson] = useState(JSON.stringify(lesson.content, null, 2));
  const [isPending, setIsPending] = useState(false);
  const [isDeletePending, setIsDeletePending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  async function handleSave(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setIsPending(true);
    setError(null);
    setSuccess(null);

    const payload: InternalAdminLessonUpdateRequest = {};
    const cleanTitle = title.trim();
    const parsedOrder = Number.parseInt(orderIndex, 10);
    const parsedContent = parseJsonObject(contentJson);
    if (!cleanTitle || !Number.isFinite(parsedOrder) || parsedOrder <= 0 || !parsedContent) {
      setError("Title, order, and JSON content are required.");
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
      setSuccess("No changes.");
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

      setTitle(body.title);
      setOrderIndex(String(body.order_index));
      setIsRequired(body.is_required);
      setContentJson(JSON.stringify(body.content, null, 2));
      setSuccess("Saved.");
      await onRefresh();
    } catch {
      setError("Unable to update lesson right now.");
    } finally {
      setIsPending(false);
    }
  }

  async function handleDelete() {
    const confirmed = window.confirm(`Delete lesson "${lesson.title}"?`);
    if (!confirmed) {
      return;
    }

    setIsDeletePending(true);
    setError(null);
    setSuccess(null);
    try {
      const response = await fetch(`/api/admin/lessons/${lesson.id}`, { method: "DELETE" });
      if (!response.ok) {
        const body = (await response.json().catch(() => null)) as { detail?: string } | null;
        setError(body?.detail ?? "Unable to delete lesson.");
        return;
      }
      await onRefresh();
    } catch {
      setError("Unable to delete lesson right now.");
    } finally {
      setIsDeletePending(false);
    }
  }

  return (
    <form
      className="grid gap-3 rounded-xl border border-surface-200 bg-surface-50 p-3 md:grid-cols-[minmax(0,1fr)_110px_140px_auto]"
      onSubmit={handleSave}
    >
      <div className="space-y-1 md:col-span-4">
        <input
          type="text"
          value={title}
          onChange={(event) => setTitle(event.target.value)}
          className="w-full rounded-lg border border-surface-200 bg-white px-2.5 py-2 text-sm text-ink-900 outline-none"
          required
        />
        <p className="truncate text-xs text-ink-500">
          {lesson.lesson_type.toUpperCase()} - Lesson ID: {lesson.id}
        </p>
      </div>

      <input
        type="number"
        min={1}
        value={orderIndex}
        onChange={(event) => setOrderIndex(event.target.value)}
        className="w-full rounded-lg border border-surface-200 bg-white px-2.5 py-2 text-sm text-ink-900 outline-none"
      />

      <label className="flex items-center gap-2 rounded-lg border border-surface-200 bg-white px-2.5 py-2 text-sm text-ink-700">
        <input
          type="checkbox"
          checked={isRequired}
          onChange={(event) => setIsRequired(event.target.checked)}
          className="h-4 w-4 rounded border-surface-300"
        />
        Required
      </label>

      <div className="grid gap-2 sm:grid-cols-2">
        <button
          type="submit"
          disabled={isPending || isDeletePending}
          className="rounded-lg border border-brand-300 bg-brand-100 px-3 py-2 text-sm font-medium text-brand-700 transition hover:bg-brand-50 disabled:cursor-not-allowed disabled:opacity-70"
        >
          {isPending ? "Saving..." : "Save"}
        </button>
        <button
          type="button"
          onClick={() => void handleDelete()}
          disabled={isPending || isDeletePending}
          className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-sm font-medium text-rose-700 transition hover:bg-rose-100 disabled:cursor-not-allowed disabled:opacity-70"
        >
          {isDeletePending ? "Deleting..." : "Delete"}
        </button>
      </div>

      <textarea
        value={contentJson}
        onChange={(event) => setContentJson(event.target.value)}
        className="min-h-20 w-full rounded-lg border border-surface-200 bg-white px-2.5 py-2 font-mono text-xs text-ink-900 outline-none md:col-span-4"
      />

      {(error || success) && (
        <div className="md:col-span-4">
          {error && <p className="text-xs text-rose-700">{error}</p>}
          {success && <p className="text-xs text-brand-700">{success}</p>}
        </div>
      )}
    </form>
  );
}

type QuizRowProps = {
  quiz: InternalAdminQuizRead;
  onRefresh: () => Promise<void> | void;
};

function QuizRow({ quiz, onRefresh }: QuizRowProps) {
  const [title, setTitle] = useState(quiz.title);
  const [orderIndex, setOrderIndex] = useState(String(quiz.order_index));
  const [isRequired, setIsRequired] = useState(quiz.is_required);
  const [contentJson, setContentJson] = useState(JSON.stringify(quiz.content, null, 2));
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
    if (!cleanTitle || !Number.isFinite(parsedOrder) || parsedOrder <= 0 || !parsedContent) {
      setError("Title, order, and JSON content are required.");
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
      setSuccess("No changes.");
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

      setTitle(body.title);
      setOrderIndex(String(body.order_index));
      setIsRequired(body.is_required);
      setContentJson(JSON.stringify(body.content, null, 2));
      setSuccess("Saved.");
      await onRefresh();
    } catch {
      setError("Unable to update quiz right now.");
    } finally {
      setIsPending(false);
    }
  }

  async function handleDelete() {
    const confirmed = window.confirm(`Delete quiz "${quiz.title}"?`);
    if (!confirmed) {
      return;
    }

    setIsDeletePending(true);
    setError(null);
    setSuccess(null);
    try {
      const response = await fetch(`/api/admin/quizzes/${quiz.id}`, { method: "DELETE" });
      if (!response.ok) {
        const body = (await response.json().catch(() => null)) as { detail?: string } | null;
        setError(body?.detail ?? "Unable to delete quiz.");
        return;
      }
      await onRefresh();
    } catch {
      setError("Unable to delete quiz right now.");
    } finally {
      setIsDeletePending(false);
    }
  }

  return (
    <form
      className="grid gap-3 rounded-xl border border-surface-200 bg-surface-50 p-3 md:grid-cols-[minmax(0,1fr)_110px_140px_auto]"
      onSubmit={handleSave}
    >
      <div className="space-y-1 md:col-span-4">
        <input
          type="text"
          value={title}
          onChange={(event) => setTitle(event.target.value)}
          className="w-full rounded-lg border border-surface-200 bg-white px-2.5 py-2 text-sm text-ink-900 outline-none"
          required
        />
        <p className="truncate text-xs text-ink-500">Quiz ID: {quiz.id}</p>
      </div>

      <input
        type="number"
        min={1}
        value={orderIndex}
        onChange={(event) => setOrderIndex(event.target.value)}
        className="w-full rounded-lg border border-surface-200 bg-white px-2.5 py-2 text-sm text-ink-900 outline-none"
      />

      <label className="flex items-center gap-2 rounded-lg border border-surface-200 bg-white px-2.5 py-2 text-sm text-ink-700">
        <input
          type="checkbox"
          checked={isRequired}
          onChange={(event) => setIsRequired(event.target.checked)}
          className="h-4 w-4 rounded border-surface-300"
        />
        Required
      </label>

      <div className="grid gap-2 sm:grid-cols-2">
        <button
          type="submit"
          disabled={isPending || isDeletePending}
          className="rounded-lg border border-brand-300 bg-brand-100 px-3 py-2 text-sm font-medium text-brand-700 transition hover:bg-brand-50 disabled:cursor-not-allowed disabled:opacity-70"
        >
          {isPending ? "Saving..." : "Save"}
        </button>
        <button
          type="button"
          onClick={() => void handleDelete()}
          disabled={isPending || isDeletePending}
          className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-sm font-medium text-rose-700 transition hover:bg-rose-100 disabled:cursor-not-allowed disabled:opacity-70"
        >
          {isDeletePending ? "Deleting..." : "Delete"}
        </button>
      </div>

      <textarea
        value={contentJson}
        onChange={(event) => setContentJson(event.target.value)}
        className="min-h-20 w-full rounded-lg border border-surface-200 bg-white px-2.5 py-2 font-mono text-xs text-ink-900 outline-none md:col-span-4"
      />

      {(error || success) && (
        <div className="md:col-span-4">
          {error && <p className="text-xs text-rose-700">{error}</p>}
          {success && <p className="text-xs text-brand-700">{success}</p>}
        </div>
      )}
    </form>
  );
}

function tabButtonClass(isActive: boolean): string {
  if (isActive) {
    return "rounded-xl border border-brand-300 bg-brand-100 px-3 py-2 text-left text-sm font-semibold text-brand-700";
  }
  return "rounded-xl border border-surface-200 bg-white px-3 py-2 text-left text-sm font-medium text-ink-700 transition hover:bg-surface-100 disabled:cursor-not-allowed disabled:opacity-60";
}

function buildSectionsUrl(courseId: string, page: number, pageSize: number, query: string | null): string {
  const searchParams = new URLSearchParams();
  searchParams.set("course_id", courseId);
  searchParams.set("page", String(page));
  searchParams.set("page_size", String(pageSize));
  if (query && query.trim()) {
    searchParams.set("q", query.trim());
  }
  return `/api/admin/sections?${searchParams.toString()}`;
}

function buildLessonsUrl(
  courseId: string,
  page: number,
  pageSize: number,
  query: string | null,
  sectionId: string | null
): string {
  const searchParams = new URLSearchParams();
  searchParams.set("course_id", courseId);
  searchParams.set("page", String(page));
  searchParams.set("page_size", String(pageSize));
  if (query && query.trim()) {
    searchParams.set("q", query.trim());
  }
  if (sectionId && sectionId.trim()) {
    searchParams.set("section_id", sectionId.trim());
  }
  return `/api/admin/lessons?${searchParams.toString()}`;
}

function buildQuizzesUrl(
  courseId: string,
  page: number,
  pageSize: number,
  query: string | null,
  sectionId: string | null
): string {
  const searchParams = new URLSearchParams();
  searchParams.set("course_id", courseId);
  searchParams.set("page", String(page));
  searchParams.set("page_size", String(pageSize));
  if (query && query.trim()) {
    searchParams.set("q", query.trim());
  }
  if (sectionId && sectionId.trim()) {
    searchParams.set("section_id", sectionId.trim());
  }
  return `/api/admin/quizzes?${searchParams.toString()}`;
}

function toSectionCreatePayload(courseId: string, state: SectionCreateForm): InternalAdminSectionCreateRequest | null {
  const title = state.title.trim();
  const orderIndex = Number.parseInt(state.order_index, 10);
  if (!title || !Number.isFinite(orderIndex) || orderIndex <= 0) {
    return null;
  }
  return {
    course_id: courseId,
    title,
    order_index: orderIndex
  };
}

function toLessonCreatePayload(sectionId: string, state: LessonCreateForm): InternalAdminLessonCreateRequest | null {
  const title = state.title.trim();
  const orderIndex = Number.parseInt(state.order_index, 10);
  const content = parseJsonObject(state.content_json);
  if (!title || !Number.isFinite(orderIndex) || orderIndex <= 0 || !content) {
    return null;
  }
  return {
    section_id: sectionId,
    title,
    lesson_type: state.lesson_type,
    order_index: orderIndex,
    is_required: state.is_required,
    content
  };
}

function toQuizCreatePayload(sectionId: string, state: QuizCreateForm): InternalAdminQuizCreateRequest | null {
  const title = state.title.trim();
  const orderIndex = Number.parseInt(state.order_index, 10);
  const content = parseJsonObject(state.content_json);
  if (!title || !Number.isFinite(orderIndex) || orderIndex <= 0 || !content) {
    return null;
  }
  return {
    section_id: sectionId,
    title,
    order_index: orderIndex,
    is_required: state.is_required,
    content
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

function defaultLessonTemplate(type: InternalAdminLessonType): Record<string, unknown> {
  if (type === "video") {
    return { embed_url: "https://example.com/video.m3u8" };
  }
  return { body: "Lesson content" };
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
