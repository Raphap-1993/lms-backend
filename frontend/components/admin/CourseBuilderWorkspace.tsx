"use client";

import Link from "next/link";
import { FormEvent, useEffect, useMemo, useState } from "react";

import { AdminCrudMeta, AdminCrudPager, AdminDeleteConfirmPanel, AdminRowsPerPage } from "@/components/admin/AdminCrudLayout";
import { CourseInstructorsModal } from "@/components/admin/CourseInstructorsModal";
import { RichTextComposer } from "@/components/editor/RichTextComposer";
import {
  DEFAULT_VIDEO_DOWNLOAD_LABEL,
  readTextLessonBody,
  readVideoDownloadLabel,
  readVideoDownloadUrl,
  readVideoLessonDescription
} from "@/lib/lesson-rich-text";
import type {
  AdminLessonVideoRead,
  InternalAdminCourseRead,
  InternalAdminLessonCreateRequest,
  InternalAdminLessonRead,
  InternalAdminLessonType,
  InternalAdminLessonsRead,
  InternalAdminLessonUpdateRequest,
  InternalAdminQuizCreateRequest,
  InternalAdminQuizRead,
  InternalAdminQuizzesRead,
  InternalAdminQuizUpdateRequest,
  InstructorVideoStatusRead,
  InstructorVideoUploadUrlRead,
  InternalAdminSectionCreateRequest,
  InternalAdminSectionRead,
  InternalAdminSectionsRead,
  InternalAdminSectionUpdateRequest
} from "@/lib/types";

const PAGE_SIZE_OPTIONS = [10, 20, 50] as const;
const LESSON_TYPE_OPTIONS: readonly InternalAdminLessonType[] = ["video", "text"];
const VIDEO_DRAFT_PLACEHOLDER_URL = "cloudflare://pending-upload";
const UUID_LIKE_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

type BuilderTab = "sections" | "lessons" | "quizzes";

type CourseBuilderWorkspaceProps = {
  courseId: string;
  courseTitle: string | null;
  initialCourse: InternalAdminCourseRead;
  initialTab: BuilderTab;
  initialSections: InternalAdminSectionsRead;
  initialLessons: InternalAdminLessonsRead;
  initialQuizzes: InternalAdminQuizzesRead;
};

type SectionCreateForm = {
  title: string;
};

type LessonCreateForm = {
  title: string;
  lesson_type: InternalAdminLessonType;
  is_required: boolean;
  content_json: string;
};

type QuizCreateForm = {
  title: string;
  is_required: boolean;
  content_json: string;
};

type QuizDraftQuestion = {
  id: string;
  prompt: string;
  allowMultiple: boolean;
  options: string[];
  correctAnswers: string[];
};

export function CourseBuilderWorkspace({
  courseId,
  courseTitle,
  initialCourse,
  initialTab,
  initialSections,
  initialLessons,
  initialQuizzes
}: CourseBuilderWorkspaceProps) {
  const [activeTab, setActiveTab] = useState<BuilderTab>(initialTab);

  const [sectionsData, setSectionsData] = useState(initialSections);
  const [lessonsData, setLessonsData] = useState(initialLessons);
  const [quizzesData, setQuizzesData] = useState(initialQuizzes);
  const [course, setCourse] = useState(initialCourse);
  const [courseActionPending, setCourseActionPending] = useState(false);
  const [courseActionError, setCourseActionError] = useState<string | null>(null);
  const [courseActionMessage, setCourseActionMessage] = useState<string | null>(null);
  const [isInstructorsModalOpen, setIsInstructorsModalOpen] = useState(false);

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

  const [sectionCreate, setSectionCreate] = useState<SectionCreateForm>({ title: "" });
  const [sectionCreatePending, setSectionCreatePending] = useState(false);
  const [sectionCreateMessage, setSectionCreateMessage] = useState<string | null>(null);
  const [sectionsActionMessage, setSectionsActionMessage] = useState<string | null>(null);

  const [lessonCreate, setLessonCreate] = useState<LessonCreateForm>({
    title: "",
    lesson_type: "text",
    is_required: true,
    content_json: JSON.stringify(defaultLessonTemplate("text"), null, 2)
  });
  const [lessonCreatePending, setLessonCreatePending] = useState(false);
  const [lessonCreateMessage, setLessonCreateMessage] = useState<string | null>(null);
  const [lessonsActionMessage, setLessonsActionMessage] = useState<string | null>(null);
  const [isLessonAdvancedEditorOpen, setIsLessonAdvancedEditorOpen] = useState(false);
  const [lessonTextBodyInput, setLessonTextBodyInput] = useState(
    readTextLessonBody(defaultLessonTemplate("text"))
  );
  const [lessonVideoDescriptionInput, setLessonVideoDescriptionInput] = useState(
    readVideoLessonDescription(defaultLessonTemplate("video"))
  );
  const [lessonVideoDownloadUrlInput, setLessonVideoDownloadUrlInput] = useState(
    readVideoDownloadUrl(defaultLessonTemplate("video"))
  );
  const [lessonVideoDownloadLabelInput, setLessonVideoDownloadLabelInput] = useState(
    readVideoDownloadLabel(defaultLessonTemplate("video"))
  );

  const [quizCreate, setQuizCreate] = useState<QuizCreateForm>({
    title: "",
    is_required: true,
    content_json: JSON.stringify(defaultQuizTemplate(), null, 2)
  });
  const [quizCreatePending, setQuizCreatePending] = useState(false);
  const [quizCreateMessage, setQuizCreateMessage] = useState<string | null>(null);
  const [quizzesActionMessage, setQuizzesActionMessage] = useState<string | null>(null);
  const [isQuizAdvancedEditorOpen, setIsQuizAdvancedEditorOpen] = useState(false);
  const [quizDraftQuestions, setQuizDraftQuestions] = useState<QuizDraftQuestion[]>(
    () => parseQuizDraftQuestions(defaultQuizTemplate()) ?? [createEmptyQuizDraftQuestion()]
  );
  const [quizPassingScoreInput, setQuizPassingScoreInput] = useState("70");
  const [quizTimeLimitInput, setQuizTimeLimitInput] = useState("");

  const sectionOptions = sectionsData.sections;
  const hasSectionOptions = sectionOptions.length > 0;
  const hasSections = course.sections_count > 0;
  const hasLessons = course.lessons_count > 0;
  const hasQuizzes = course.quizzes_count > 0;
  const canPublishCourse = course.is_publishable;

  const currentCourseLabel = course.title?.trim() || courseTitle?.trim() || `Course ${courseId.slice(0, 8)}`;
  const courseStatusLabel = course.is_published ? "Published" : "Draft";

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
      pieces.push("section selected");
    }
    return pieces.join(" - ");
  }, [lessonsData]);

  const quizzesSummary = useMemo(() => {
    const pieces = [`${quizzesData.total_items} quizzes`];
    if (quizzesData.query) {
      pieces.push(`query "${quizzesData.query}"`);
    }
    if (quizzesData.section_id) {
      pieces.push("section selected");
    }
    return pieces.join(" - ");
  }, [quizzesData]);

  const stepItems = useMemo(
    () => [
      {
        key: "sections" as const,
        label: "1. Sections / modules",
        done: hasSections,
        locked: false
      },
      {
        key: "lessons" as const,
        label: "2. Lessons",
        done: hasLessons,
        locked: !hasSections
      },
      {
        key: "quizzes" as const,
        label: "3. Quizzes",
        done: hasQuizzes,
        locked: !hasSections
      }
    ],
    [hasLessons, hasQuizzes, hasSections]
  );

  const completedSteps = stepItems.filter((step) => step.done).length;
  const progressLabel = `${completedSteps}/3 complete`;
  const nextStep = useMemo(() => {
    if (activeTab === "sections") {
      return hasSections ? ("lessons" as BuilderTab) : null;
    }
    if (activeTab === "lessons") {
      return hasSections ? ("quizzes" as BuilderTab) : null;
    }
    return null;
  }, [activeTab, hasSections]);

  useEffect(() => {
    if (!hasSections && activeTab !== "sections") {
      setActiveTab("sections");
    }
  }, [activeTab, hasSections]);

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
    setSectionsActionMessage(null);
    setSectionsError(null);

    const payload = toSectionCreatePayload(courseId, sectionCreate);
    if (!payload) {
      setSectionsError("Title is required.");
      setSectionCreatePending(false);
      return;
    }

    try {
      const shouldAdvanceToLessons = !hasSections;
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

      setSectionCreate({ title: "" });
      setSelectedSectionId(body.id);
      setSectionCreateMessage("Section created.");

      await loadSections({ page: 1, pageSize: sectionsData.page_size, query: sectionsData.query ?? null });
      await Promise.all([
        loadLessons({ page: 1, pageSize: lessonsData.page_size, query: lessonsData.query ?? null, sectionId: body.id }),
        loadQuizzes({ page: 1, pageSize: quizzesData.page_size, query: quizzesData.query ?? null, sectionId: body.id })
      ]);
      await reloadCourseOperations();
      if (shouldAdvanceToLessons) {
        setActiveTab("lessons");
      }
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
    setLessonsActionMessage(null);
    setLessonsError(null);

    if (!selectedSectionId) {
      setLessonsError("Select an active section context first.");
      setLessonCreatePending(false);
      return;
    }

    const payload = toLessonCreatePayload(selectedSectionId, lessonCreate);
    if (!payload) {
      setLessonsError("Title and valid content JSON are required.");
      setLessonCreatePending(false);
      return;
    }

    try {
      const shouldAdvanceToQuizzes = !hasLessons;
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
        is_required: true,
        content_json: JSON.stringify(
          lessonCreate.lesson_type === "video"
            ? applyVideoDownloadFields(
                {
                  ...defaultLessonTemplate("video"),
                  description_html: readVideoLessonDescription(defaultLessonTemplate("video"))
                },
                readVideoDownloadUrl(defaultLessonTemplate("video")),
                readVideoDownloadLabel(defaultLessonTemplate("video"))
              )
            : defaultLessonTemplate("text"),
          null,
          2
        )
      });
      setIsLessonAdvancedEditorOpen(false);
      setLessonTextBodyInput(readTextLessonBody(defaultLessonTemplate("text")));
      setLessonVideoDescriptionInput(readVideoLessonDescription(defaultLessonTemplate("video")));
      setLessonVideoDownloadUrlInput(readVideoDownloadUrl(defaultLessonTemplate("video")));
      setLessonVideoDownloadLabelInput(readVideoDownloadLabel(defaultLessonTemplate("video")));
      setLessonCreateMessage("Lesson created.");

      await loadLessons({
        page: 1,
        pageSize: lessonsData.page_size,
        query: lessonsData.query ?? null,
        sectionId: lessonsSectionFilter || selectedSectionId
      });
      await reloadCourseOperations();
      if (shouldAdvanceToQuizzes) {
        setActiveTab("quizzes");
      }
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
    setQuizzesActionMessage(null);
    setQuizzesError(null);

    if (!selectedSectionId) {
      setQuizzesError("Select an active section context first.");
      setQuizCreatePending(false);
      return;
    }

    const payload = toQuizCreatePayload(selectedSectionId, quizCreate);
    if (!payload) {
      setQuizzesError("Title and valid quiz JSON are required.");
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
        is_required: true,
        content_json: JSON.stringify(defaultQuizTemplate(), null, 2)
      });
      setIsQuizAdvancedEditorOpen(false);
      setQuizDraftQuestions(parseQuizDraftQuestions(defaultQuizTemplate()) ?? [createEmptyQuizDraftQuestion()]);
      setQuizPassingScoreInput("70");
      setQuizTimeLimitInput("");
      setQuizCreateMessage("Quiz created.");

      await loadQuizzes({
        page: 1,
        pageSize: quizzesData.page_size,
        query: quizzesData.query ?? null,
        sectionId: quizzesSectionFilter || selectedSectionId
      });
      await reloadCourseOperations();
    } catch {
      setQuizzesError("Unable to create quiz right now.");
    } finally {
      setQuizCreatePending(false);
    }
  }

  function updateLessonCreateVideoContent(
    patch: Record<string, unknown>,
    nextDownloadUrl: string = lessonVideoDownloadUrlInput,
    nextDownloadLabel: string = lessonVideoDownloadLabelInput
  ) {
    const parsed = parseJsonObject(lessonCreate.content_json) ?? {};
    const hasVideoSource =
      typeof parsed.embed_url === "string" ||
      typeof parsed.stream_id === "string";
    const base = hasVideoSource ? parsed : { ...defaultLessonTemplate("video"), ...parsed };
    const merged = {
      ...base,
      ...patch
    };
    const normalized = applyVideoDownloadFields(merged, nextDownloadUrl, nextDownloadLabel);
    setLessonCreate((prev) => ({
      ...prev,
      content_json: JSON.stringify(normalized, null, 2)
    }));
  }

  function handleLessonTypeChange(nextType: InternalAdminLessonType) {
    if (nextType === "text") {
      const body = lessonTextBodyInput.trim() ? lessonTextBodyInput : readTextLessonBody(defaultLessonTemplate("text"));
      setLessonCreate((prev) => ({
        ...prev,
        lesson_type: nextType,
        content_json: JSON.stringify({ body }, null, 2)
      }));
      return;
    }

    setLessonCreate((prev) => ({
      ...prev,
      lesson_type: nextType,
      content_json: JSON.stringify(
        applyVideoDownloadFields(
          {
            ...defaultLessonTemplate("video"),
            description_html: lessonVideoDescriptionInput
          },
          lessonVideoDownloadUrlInput,
          lessonVideoDownloadLabelInput
        ),
        null,
        2
      )
    }));
  }

  function syncQuizContentJson(
    nextQuestions: QuizDraftQuestion[],
    nextPassingScoreInput?: string,
    nextTimeLimitInput?: string
  ) {
    const nextContent = buildQuizContent(
      nextQuestions,
      nextPassingScoreInput ?? quizPassingScoreInput,
      nextTimeLimitInput ?? quizTimeLimitInput
    );
    setQuizCreate((prev) => ({
      ...prev,
      content_json: JSON.stringify(nextContent, null, 2)
    }));
  }

  function applyQuizQuestionsUpdate(
    updater: (prev: QuizDraftQuestion[]) => QuizDraftQuestion[]
  ) {
    setQuizDraftQuestions((prev) => {
      const next = updater(prev);
      syncQuizContentJson(next);
      return next;
    });
  }

  function handleQuizPromptChange(questionId: string, nextPrompt: string) {
    applyQuizQuestionsUpdate((prev) =>
      prev.map((question) =>
        question.id === questionId ? { ...question, prompt: nextPrompt } : question
      )
    );
  }

  function handleQuizModeChange(questionId: string, mode: "single" | "multiple") {
    const allowMultiple = mode === "multiple";
    applyQuizQuestionsUpdate((prev) =>
      prev.map((question) => {
        if (question.id !== questionId) {
          return question;
        }

        const normalized = normalizeQuizDraftQuestion({
          ...question,
          allowMultiple,
        });
        return {
          ...normalized,
          correctAnswers: allowMultiple
            ? normalized.correctAnswers
            : [normalized.correctAnswers[0]],
        };
      })
    );
  }

  function handleQuizOptionChange(questionId: string, optionIndex: number, nextValue: string) {
    applyQuizQuestionsUpdate((prev) =>
      prev.map((question) => {
        if (question.id !== questionId) {
          return question;
        }

        const nextOptions = [...question.options];
        if (optionIndex < 0 || optionIndex >= nextOptions.length) {
          return question;
        }
        nextOptions[optionIndex] = nextValue;

        return normalizeQuizDraftQuestion({
          ...question,
          options: nextOptions,
        });
      })
    );
  }

  function handleQuizOptionAdd(questionId: string) {
    applyQuizQuestionsUpdate((prev) =>
      prev.map((question) => {
        if (question.id !== questionId) {
          return question;
        }
        const nextOptions = [...question.options, ""];
        return normalizeQuizDraftQuestion({
          ...question,
          options: nextOptions,
        });
      })
    );
  }

  function handleQuizOptionRemove(questionId: string, optionIndex: number) {
    applyQuizQuestionsUpdate((prev) =>
      prev.map((question) => {
        if (question.id !== questionId || question.options.length <= 2) {
          return question;
        }

        const nextOptions = question.options.filter((_, index) => index !== optionIndex);
        return normalizeQuizDraftQuestion({
          ...question,
          options: nextOptions,
        });
      })
    );
  }

  function handleQuizCorrectAnswerToggle(questionId: string, optionValue: string, selected: boolean) {
    applyQuizQuestionsUpdate((prev) =>
      prev.map((question) => {
        if (question.id !== questionId) {
          return question;
        }

        if (question.allowMultiple) {
          const nextCorrectAnswers = selected
            ? Array.from(new Set([...question.correctAnswers, optionValue]))
            : question.correctAnswers.filter((answer) => answer !== optionValue);
          return normalizeQuizDraftQuestion({
            ...question,
            correctAnswers: nextCorrectAnswers,
          });
        }

        return normalizeQuizDraftQuestion({
          ...question,
          correctAnswers: [optionValue],
        });
      })
    );
  }

  function handleQuizQuestionAdd() {
    applyQuizQuestionsUpdate((prev) => [...prev, createEmptyQuizDraftQuestion()]);
  }

  function handleQuizQuestionRemove(questionId: string) {
    applyQuizQuestionsUpdate((prev) => {
      if (prev.length <= 1) {
        return prev;
      }
      const next = prev.filter((question) => question.id !== questionId);
      return next.length > 0 ? next : [createEmptyQuizDraftQuestion()];
    });
  }

  function handleSectionContextChange(sectionId: string) {
    setSelectedSectionId(sectionId);
    setLessonsSectionFilter(sectionId);
    setQuizzesSectionFilter(sectionId);
  }

  function switchBuilderTab(tab: BuilderTab) {
    if (!hasSections && tab !== "sections") {
      setSectionsError("Create the first section to unlock this step.");
      setActiveTab("sections");
      return;
    }
    setActiveTab(tab);
  }

  async function reloadCourseOperations() {
    try {
      const response = await fetch(`/api/admin/courses/${courseId}`, { method: "GET" });
      const body = (await response.json()) as InternalAdminCourseRead & { detail?: string };
      if (!response.ok) {
        return;
      }
      setCourse(body);
    } catch {
      // Keep current counters if refresh fails; CRUD errors are handled by each operation.
    }
  }

  async function handleCoursePublicationToggle(nextPublished: boolean) {
    if (nextPublished && !canPublishCourse) {
      setCourseActionError("Complete sections, lessons, and quizzes before publishing.");
      setCourseActionMessage(null);
      return;
    }

    setCourseActionPending(true);
    setCourseActionError(null);
    setCourseActionMessage(null);
    try {
      const response = await fetch(`/api/admin/courses/${courseId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ is_published: nextPublished })
      });
      const body = (await response.json()) as InternalAdminCourseRead & { detail?: string };
      if (!response.ok) {
        setCourseActionError(body.detail ?? "Unable to update publication state.");
        return;
      }
      setCourse(body);
      setCourseActionMessage(nextPublished ? "Course published." : "Course moved to draft.");
    } catch {
      setCourseActionError("Unable to update publication state right now.");
    } finally {
      setCourseActionPending(false);
    }
  }

  return (
    <div className="space-y-4">
      <section className="rounded-2xl border border-white/70 bg-white/90 p-4 shadow-soft backdrop-blur">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-xs uppercase tracking-[0.12em] text-ink-500">Course builder</p>
            <h2 className="text-2xl font-semibold text-ink-900">{currentCourseLabel}</h2>
            <p className="text-sm text-ink-500">
              Status: <span className="font-medium text-ink-700">{courseStatusLabel}</span>
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Link
              href="/admin/courses"
              className="inline-flex items-center rounded-xl border border-surface-200 bg-white px-3 py-2 text-sm font-medium text-ink-700 transition hover:bg-surface-100"
            >
              Back to courses
            </Link>
            <button
              type="button"
              onClick={() => setIsInstructorsModalOpen(true)}
              className="inline-flex items-center rounded-xl border border-surface-200 bg-white px-3 py-2 text-sm font-medium text-ink-700 transition hover:bg-surface-100"
            >
              Instructors
            </button>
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
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="text-xs uppercase tracking-[0.12em] text-ink-500">Course operations</p>
            <h3 className="text-lg font-semibold text-ink-900">Publication readiness</h3>
            <p className="text-sm text-ink-500">
              Publish when the course has at least one section, lesson, and quiz.
            </p>
          </div>
          <button
            type="button"
            onClick={() => void handleCoursePublicationToggle(!course.is_published)}
            disabled={courseActionPending || (!course.is_published && !canPublishCourse)}
            className="inline-flex items-center rounded-xl border border-surface-200 bg-white px-3 py-2 text-sm font-semibold text-ink-700 transition hover:bg-surface-100 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {courseActionPending
              ? "Updating..."
              : course.is_published
              ? "Move to draft"
              : canPublishCourse
              ? "Publish course"
              : "Complete content first"}
          </button>
        </div>

        <div className="mt-3 grid gap-2 sm:grid-cols-3">
          <div className="rounded-xl border border-surface-200 bg-surface-50 px-3 py-2">
            <p className="text-xs uppercase tracking-[0.1em] text-ink-500">Sections</p>
            <p className="text-sm font-semibold text-ink-900">{course.sections_count}</p>
          </div>
          <div className="rounded-xl border border-surface-200 bg-surface-50 px-3 py-2">
            <p className="text-xs uppercase tracking-[0.1em] text-ink-500">Lessons</p>
            <p className="text-sm font-semibold text-ink-900">{course.lessons_count}</p>
          </div>
          <div className="rounded-xl border border-surface-200 bg-surface-50 px-3 py-2">
            <p className="text-xs uppercase tracking-[0.1em] text-ink-500">Quizzes</p>
            <p className="text-sm font-semibold text-ink-900">{course.quizzes_count}</p>
          </div>
        </div>

        <div className="mt-3 rounded-xl border border-surface-200 bg-surface-50 px-3 py-2">
          <p className="text-xs uppercase tracking-[0.1em] text-ink-500">Publish checklist</p>
          <ul className="mt-2 space-y-1 text-sm text-ink-700">
            <li>{hasSections ? "Done" : "Pending"} - At least one section</li>
            <li>{hasLessons ? "Done" : "Pending"} - At least one lesson</li>
            <li>{hasQuizzes ? "Done" : "Pending"} - At least one quiz</li>
          </ul>
        </div>

        {courseActionMessage && <p className="mt-2 text-sm text-brand-700">{courseActionMessage}</p>}
        {courseActionError && <p className="mt-2 text-sm text-rose-700">{courseActionError}</p>}
      </section>

      <section className="rounded-2xl border border-white/70 bg-white/85 p-4 shadow-soft backdrop-blur">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div>
            <p className="text-xs uppercase tracking-[0.12em] text-ink-500">Builder flow</p>
            <p className="text-sm font-medium text-ink-700">{progressLabel}</p>
          </div>
          {nextStep && (
            <button
              type="button"
              onClick={() => switchBuilderTab(nextStep)}
              className="inline-flex items-center rounded-xl border border-surface-200 bg-white px-3 py-2 text-sm font-medium text-ink-700 transition hover:bg-surface-100"
            >
              Continue to {nextStep === "lessons" ? "Lessons" : "Quizzes"}
            </button>
          )}
        </div>

        <div className="grid gap-3 md:grid-cols-3">
          {stepItems.map((step) => (
            <button
              key={step.key}
              type="button"
              onClick={() => switchBuilderTab(step.key)}
              className={tabButtonClass(activeTab === step.key)}
              disabled={step.locked}
            >
              <span>{step.label}</span>
              <span className="mt-1 block text-xs font-normal text-ink-500">
                {step.done ? "Completed" : step.locked ? "Locked" : "Pending"}
              </span>
            </button>
          ))}
        </div>

        <div className="mt-3 grid gap-3 lg:grid-cols-[240px_minmax(0,1fr)]">
          <label className="space-y-1">
            <span className="text-xs uppercase tracking-[0.1em] text-ink-500">Active section context</span>
            <select
              value={selectedSectionId}
              onChange={(event) => handleSectionContextChange(event.target.value)}
              className="w-full rounded-xl border border-surface-200 bg-white px-3 py-2 text-sm text-ink-900 outline-none"
              disabled={!hasSectionOptions}
            >
              {!hasSectionOptions && <option value="">No sections in this view</option>}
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
        {!hasSections && (
          <p className="mt-2 rounded-xl border border-surface-200 bg-surface-50 px-3 py-2 text-sm text-ink-600">
            Start here: create your first section to unlock lessons and quizzes.
          </p>
        )}
      </section>

      <CourseInstructorsModal
        isOpen={isInstructorsModalOpen}
        courseId={courseId}
        courseTitle={currentCourseLabel}
        onClose={() => setIsInstructorsModalOpen(false)}
      />

      {activeTab === "sections" && (
        <section className="space-y-3 rounded-2xl border border-white/70 bg-white/85 p-4 shadow-soft backdrop-blur">
          <h3 className="text-lg font-semibold text-ink-900">Sections</h3>

          <form className="grid gap-3 lg:grid-cols-[minmax(0,1fr)_auto]" onSubmit={handleCreateSection}>
            <input
              type="text"
              value={sectionCreate.title}
              onChange={(event) => setSectionCreate((prev) => ({ ...prev, title: event.target.value }))}
              placeholder="New section title"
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
          <p className="text-xs text-ink-500">Section order is assigned automatically.</p>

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
          {sectionsActionMessage && <p className="text-sm text-brand-700">{sectionsActionMessage}</p>}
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
                onDeleted={(deletedSection) => {
                  setSectionsActionMessage(`Section "${deletedSection.title}" deleted.`);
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
                  ]).finally(() => {
                    void reloadCourseOperations();
                  });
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
            <p className="rounded-xl border border-surface-200 bg-surface-50 px-3 py-2 text-sm text-ink-600">
              Lesson order is assigned automatically.
            </p>

            <select
              value={lessonCreate.lesson_type}
              onChange={(event) => handleLessonTypeChange(event.target.value as InternalAdminLessonType)}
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

            {lessonCreate.lesson_type === "text" && (
              <label className="lg:col-span-2 space-y-1">
                <span className="text-xs uppercase tracking-[0.1em] text-ink-500">Lesson body</span>
                <RichTextComposer
                  value={lessonTextBodyInput}
                  onChange={(nextValue) => {
                    setLessonTextBodyInput(nextValue);
                    setLessonCreate((prev) => ({
                      ...prev,
                      content_json: JSON.stringify({ body: nextValue }, null, 2)
                    }));
                  }}
                  helperText="Rich text mode for text lessons. Use Advanced JSON only for complex manual edits."
                  disabled={!hasSections}
                />
              </label>
            )}

            {lessonCreate.lesson_type === "video" && (
              <div className="lg:col-span-2 space-y-2 rounded-xl border border-brand-200 bg-brand-50/60 p-3">
                <p className="text-xs uppercase tracking-[0.1em] text-ink-500">Video description</p>
                <RichTextComposer
                  value={lessonVideoDescriptionInput}
                  onChange={(nextValue) => {
                    setLessonVideoDescriptionInput(nextValue);
                    updateLessonCreateVideoContent({ description_html: nextValue });
                  }}
                  helperText="Description shown under the video player for students."
                  disabled={!hasSections}
                />
                <label className="space-y-1">
                  <span className="text-xs uppercase tracking-[0.1em] text-ink-500">Download URL</span>
                  <input
                    type="url"
                    value={lessonVideoDownloadUrlInput}
                    onChange={(event) => {
                      const nextValue = event.target.value;
                      setLessonVideoDownloadUrlInput(nextValue);
                      updateLessonCreateVideoContent(
                        { description_html: lessonVideoDescriptionInput },
                        nextValue,
                        lessonVideoDownloadLabelInput
                      );
                    }}
                    placeholder="https://... (PDF or MP3 link)"
                    className="w-full rounded-xl border border-surface-200 bg-white px-3 py-2 text-sm text-ink-900 outline-none"
                    disabled={!hasSections}
                  />
                </label>
                <label className="space-y-1">
                  <span className="text-xs uppercase tracking-[0.1em] text-ink-500">Download button label</span>
                  <input
                    type="text"
                    value={lessonVideoDownloadLabelInput}
                    onChange={(event) => {
                      const nextValue = event.target.value;
                      setLessonVideoDownloadLabelInput(nextValue);
                      updateLessonCreateVideoContent(
                        { description_html: lessonVideoDescriptionInput },
                        lessonVideoDownloadUrlInput,
                        nextValue
                      );
                    }}
                    placeholder={DEFAULT_VIDEO_DOWNLOAD_LABEL}
                    className="w-full rounded-xl border border-surface-200 bg-white px-3 py-2 text-sm text-ink-900 outline-none"
                    disabled={!hasSections}
                  />
                </label>

                <p className="text-xs uppercase tracking-[0.1em] text-brand-700">Video workflow</p>
                <p className="text-sm text-ink-700">
                  Create the lesson first, then use the Cloudflare controls in each lesson row to generate upload URL,
                  check stream status, and attach metadata.
                </p>
                <div className="flex flex-wrap gap-2">
                  <Link
                    href="/admin/settings/manual#cloudflare"
                    className="inline-flex items-center rounded-xl border border-surface-200 bg-white px-3 py-2 text-sm font-medium text-ink-700 transition hover:bg-surface-100"
                  >
                    Cloudflare guide
                  </Link>
                </div>
              </div>
            )}

            <label className="lg:col-span-2 space-y-1">
              <button
                type="button"
                onClick={() => setIsLessonAdvancedEditorOpen((prev) => !prev)}
                className="rounded-lg border border-surface-200 bg-white px-2.5 py-1.5 text-xs font-medium text-ink-700 transition hover:bg-surface-100"
                disabled={!hasSections}
              >
                {isLessonAdvancedEditorOpen ? "Hide advanced JSON" : "Advanced JSON"}
              </button>
              {isLessonAdvancedEditorOpen && (
                <textarea
                  value={lessonCreate.content_json}
                  onChange={(event) => {
                    const nextValue = event.target.value;
                    setLessonCreate((prev) => ({ ...prev, content_json: nextValue }));
                    if (lessonCreate.lesson_type === "text") {
                      const parsed = parseJsonObject(nextValue);
                      if (parsed) {
                        setLessonTextBodyInput(readTextLessonBody(parsed));
                      }
                    }
                    if (lessonCreate.lesson_type === "video") {
                      const parsed = parseJsonObject(nextValue);
                      if (parsed) {
                        setLessonVideoDescriptionInput(readVideoLessonDescription(parsed));
                        setLessonVideoDownloadUrlInput(readVideoDownloadUrl(parsed));
                        setLessonVideoDownloadLabelInput(readVideoDownloadLabel(parsed));
                      }
                    }
                  }}
                  className="mt-2 min-h-24 w-full rounded-xl border border-surface-200 bg-white px-3 py-2 font-mono text-xs text-ink-900 outline-none sm:min-h-28"
                  disabled={!hasSections}
                />
              )}
            </label>

            <div className="lg:col-span-2">
              <button
                type="submit"
                disabled={!hasSections || lessonCreatePending}
                className="inline-flex items-center rounded-xl bg-aya-gradient px-4 py-2 text-sm font-semibold text-white shadow-float disabled:cursor-not-allowed disabled:opacity-70"
              >
                {lessonCreatePending ? "Creating..." : "Create lesson"}
              </button>
            </div>
          </form>

          <div className="grid gap-2 lg:grid-cols-[minmax(0,1fr)_220px_auto]">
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
          {lessonsActionMessage && <p className="text-sm text-brand-700">{lessonsActionMessage}</p>}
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
                onDeleted={(deletedLesson) => {
                  setLessonsActionMessage(`Lesson "${deletedLesson.title}" deleted.`);
                  void loadLessons({
                    page: lessonsData.page,
                    pageSize: lessonsData.page_size,
                    query: lessonsData.query ?? null,
                    sectionId: lessonsSectionFilter || null
                  }).finally(() => {
                    void reloadCourseOperations();
                  });
                }}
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
            <p className="rounded-xl border border-surface-200 bg-surface-50 px-3 py-2 text-sm text-ink-600">
              Quiz order is assigned automatically.
            </p>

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

            <input
              type="number"
              min={0}
              max={100}
              value={quizPassingScoreInput}
              onChange={(event) => {
                const nextValue = event.target.value;
                setQuizPassingScoreInput(nextValue);
                syncQuizContentJson(quizDraftQuestions, nextValue);
              }}
              placeholder="Passing score 0-100"
              className="w-full rounded-xl border border-surface-200 bg-white px-3 py-2 text-sm text-ink-900 outline-none"
              disabled={!hasSections}
            />

            <input
              type="number"
              min={1}
              value={quizTimeLimitInput}
              onChange={(event) => {
                const nextValue = event.target.value;
                setQuizTimeLimitInput(nextValue);
                syncQuizContentJson(quizDraftQuestions, quizPassingScoreInput, nextValue);
              }}
              placeholder="Time limit in seconds (optional)"
              className="w-full rounded-xl border border-surface-200 bg-white px-3 py-2 text-sm text-ink-900 outline-none"
              disabled={!hasSections}
            />

            <div className="lg:col-span-2 space-y-3 rounded-xl border border-surface-200 bg-white p-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className="text-xs uppercase tracking-[0.1em] text-ink-500">Questions builder</p>
                  <p className="text-sm text-ink-600">
                    Add one or more questions. Choose single-answer or multi-answer per question.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={handleQuizQuestionAdd}
                  disabled={!hasSections}
                  className="rounded-lg border border-surface-200 bg-surface-50 px-3 py-1.5 text-xs font-medium text-ink-700 transition hover:bg-surface-100 disabled:cursor-not-allowed disabled:opacity-70"
                >
                  Add question
                </button>
              </div>

              <div className="space-y-3">
                {quizDraftQuestions.map((question, questionIndex) => (
                  <div key={question.id} className="space-y-3 rounded-xl border border-surface-200 bg-surface-50 p-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <p className="text-sm font-semibold text-ink-800">Question {questionIndex + 1}</p>
                      <button
                        type="button"
                        onClick={() => handleQuizQuestionRemove(question.id)}
                        disabled={!hasSections || quizDraftQuestions.length <= 1}
                        className="rounded-lg border border-rose-200 bg-rose-50 px-2.5 py-1 text-xs font-medium text-rose-700 transition hover:bg-rose-100 disabled:cursor-not-allowed disabled:opacity-70"
                      >
                        Remove
                      </button>
                    </div>

                    <div className="grid gap-2 lg:grid-cols-[minmax(0,1fr)_220px]">
                      <input
                        type="text"
                        value={question.prompt}
                        onChange={(event) => handleQuizPromptChange(question.id, event.target.value)}
                        placeholder="Write the question prompt"
                        className="w-full rounded-lg border border-surface-200 bg-white px-3 py-2 text-sm text-ink-900 outline-none"
                        disabled={!hasSections}
                      />
                      <select
                        value={question.allowMultiple ? "multiple" : "single"}
                        onChange={(event) => handleQuizModeChange(question.id, event.target.value as "single" | "multiple")}
                        className="rounded-lg border border-surface-200 bg-white px-3 py-2 text-sm text-ink-900 outline-none"
                        disabled={!hasSections}
                      >
                        <option value="single">Single correct answer</option>
                        <option value="multiple">Multiple correct answers</option>
                      </select>
                    </div>

                    <div className="space-y-2">
                      {question.options.map((option, optionIndex) => {
                        const fallbackOption = quizOptionLabel(optionIndex);
                        const optionValue = option.trim() || fallbackOption;
                        const isSelected = question.correctAnswers.includes(optionValue);
                        const selectionType = question.allowMultiple ? "checkbox" : "radio";

                        return (
                          <div key={`${question.id}-${optionIndex}`} className="grid gap-2 lg:grid-cols-[auto_minmax(0,1fr)_auto]">
                            <label className="inline-flex items-center gap-2 rounded-lg border border-surface-200 bg-white px-3 py-2 text-xs text-ink-700">
                              <input
                                type={selectionType}
                                name={`quiz-answer-${question.id}`}
                                checked={isSelected}
                                onChange={(event) =>
                                  handleQuizCorrectAnswerToggle(question.id, optionValue, event.target.checked)
                                }
                                className="h-4 w-4 rounded border-surface-300"
                                disabled={!hasSections}
                              />
                              Correct
                            </label>
                            <input
                              type="text"
                              value={option}
                              onChange={(event) => handleQuizOptionChange(question.id, optionIndex, event.target.value)}
                              placeholder={fallbackOption}
                              className="w-full rounded-lg border border-surface-200 bg-white px-3 py-2 text-sm text-ink-900 outline-none"
                              disabled={!hasSections}
                            />
                            <button
                              type="button"
                              onClick={() => handleQuizOptionRemove(question.id, optionIndex)}
                              disabled={!hasSections || question.options.length <= 2}
                              className="rounded-lg border border-surface-200 bg-white px-2.5 py-2 text-xs font-medium text-ink-700 transition hover:bg-surface-100 disabled:cursor-not-allowed disabled:opacity-70"
                            >
                              Remove
                            </button>
                          </div>
                        );
                      })}
                    </div>

                    <button
                      type="button"
                      onClick={() => handleQuizOptionAdd(question.id)}
                      disabled={!hasSections}
                      className="rounded-lg border border-surface-200 bg-white px-3 py-1.5 text-xs font-medium text-ink-700 transition hover:bg-surface-100 disabled:cursor-not-allowed disabled:opacity-70"
                    >
                      Add option
                    </button>
                  </div>
                ))}
              </div>
            </div>

            <label className="lg:col-span-2 space-y-1">
              <button
                type="button"
                onClick={() => setIsQuizAdvancedEditorOpen((prev) => !prev)}
                className="rounded-lg border border-surface-200 bg-white px-2.5 py-1.5 text-xs font-medium text-ink-700 transition hover:bg-surface-100"
                disabled={!hasSections}
              >
                {isQuizAdvancedEditorOpen ? "Hide advanced JSON" : "Advanced JSON"}
              </button>
              {isQuizAdvancedEditorOpen && (
                <textarea
                  value={quizCreate.content_json}
                  onChange={(event) => {
                    const nextValue = event.target.value;
                    setQuizCreate((prev) => ({ ...prev, content_json: nextValue }));
                    const parsed = parseJsonObject(nextValue);
                    if (!parsed) {
                      return;
                    }
                    const parsedQuestions = parseQuizDraftQuestions(parsed);
                  if (parsedQuestions) {
                    setQuizDraftQuestions(parsedQuestions);
                  }
                  const parsedPassingScore = parsed.passing_score;
                  if (typeof parsedPassingScore === "number" && Number.isFinite(parsedPassingScore)) {
                    setQuizPassingScoreInput(String(clampPassingScore(parsedPassingScore)));
                  }
                  const parsedTimeLimit = readContentNumber(parsed, "time_limit_seconds");
                  setQuizTimeLimitInput(parsedTimeLimit ? String(parsedTimeLimit) : "");
                }}
                  className="mt-2 min-h-24 w-full rounded-xl border border-surface-200 bg-white px-3 py-2 font-mono text-xs text-ink-900 outline-none sm:min-h-28"
                  disabled={!hasSections}
                />
              )}
            </label>

            <div className="lg:col-span-2">
              <button
                type="submit"
                disabled={!hasSections || quizCreatePending}
                className="inline-flex items-center rounded-xl bg-aya-gradient px-4 py-2 text-sm font-semibold text-white shadow-float disabled:cursor-not-allowed disabled:opacity-70"
              >
                {quizCreatePending ? "Creating..." : "Create quiz"}
              </button>
            </div>
          </form>

          <div className="grid gap-2 lg:grid-cols-[minmax(0,1fr)_220px_auto]">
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
          {quizzesActionMessage && <p className="text-sm text-brand-700">{quizzesActionMessage}</p>}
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
                onDeleted={(deletedQuiz) => {
                  setQuizzesActionMessage(`Quiz "${deletedQuiz.title}" deleted.`);
                  void loadQuizzes({
                    page: quizzesData.page,
                    pageSize: quizzesData.page_size,
                    query: quizzesData.query ?? null,
                    sectionId: quizzesSectionFilter || null
                  }).finally(() => {
                    void reloadCourseOperations();
                  });
                }}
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
  onDeleted: (deletedSection: { id: string; title: string }) => Promise<void> | void;
};

function SectionRow({ section, isFocused, onFocus, onUpdated, onDeleted }: SectionRowProps) {
  const [title, setTitle] = useState(section.title);
  const [orderIndex, setOrderIndex] = useState(String(section.order_index));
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
      setIsDeleteConfirmOpen(false);
      await onDeleted({ id: section.id, title: section.title });
    } catch {
      setError("Unable to delete section right now.");
    } finally {
      setIsDeletePending(false);
    }
  }

  return (
    <form
      className="grid gap-3 rounded-xl border border-surface-200 bg-surface-50 p-3 lg:grid-cols-[minmax(0,1fr)_120px_auto]"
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
        <p className="truncate text-xs text-ink-500">Module in current course</p>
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
          onClick={() => {
            setIsDeleteConfirmOpen((prev) => !prev);
            setError(null);
            setSuccess(null);
          }}
          disabled={isPending || isDeletePending}
          className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-sm font-medium text-rose-700 transition hover:bg-rose-100 disabled:cursor-not-allowed disabled:opacity-70"
        >
          Delete
        </button>
      </div>

      <div className="lg:col-span-3">
        <AdminDeleteConfirmPanel
          isOpen={isDeleteConfirmOpen}
          title="Confirm section deletion"
          description={`Delete "${section.title}" and its related lessons/quizzes?`}
          onCancel={() => setIsDeleteConfirmOpen(false)}
          onConfirm={() => void handleDelete()}
          isPending={isDeletePending}
        />
      </div>

      {(error || success) && (
        <div className="lg:col-span-3">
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
  onDeleted: (deletedLesson: { id: string; title: string }) => Promise<void> | void;
};

function LessonRow({ lesson, onRefresh, onDeleted }: LessonRowProps) {
  const isVideoLesson = lesson.lesson_type === "video";
  const isTextLesson = lesson.lesson_type === "text";
  const [title, setTitle] = useState(lesson.title);
  const [orderIndex, setOrderIndex] = useState(String(lesson.order_index));
  const [isRequired, setIsRequired] = useState(lesson.is_required);
  const [contentJson, setContentJson] = useState(JSON.stringify(lesson.content, null, 2));
  const [textBodyInput, setTextBodyInput] = useState(readTextLessonBody(lesson.content));
  const [videoDescriptionInput, setVideoDescriptionInput] = useState(readVideoLessonDescription(lesson.content));
  const [videoDownloadUrlInput, setVideoDownloadUrlInput] = useState(readVideoDownloadUrl(lesson.content));
  const [videoDownloadLabelInput, setVideoDownloadLabelInput] = useState(readVideoDownloadLabel(lesson.content));
  const [isAdvancedEditorOpen, setIsAdvancedEditorOpen] = useState(false);
  const [isDeleteConfirmOpen, setIsDeleteConfirmOpen] = useState(false);
  const [isPending, setIsPending] = useState(false);
  const [isDeletePending, setIsDeletePending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [videoStreamId, setVideoStreamId] = useState(readContentString(lesson.content, "stream_id"));
  const [videoThumbnailUrl, setVideoThumbnailUrl] = useState(readContentString(lesson.content, "thumbnail_url"));
  const [videoDurationSeconds, setVideoDurationSeconds] = useState(
    readContentNumber(lesson.content, "duration_seconds")?.toString() ?? ""
  );
  const [videoAllowResume, setVideoAllowResume] = useState(readContentBoolean(lesson.content, "allow_resume") ?? true);
  const [videoUploadUrl, setVideoUploadUrl] = useState<string | null>(null);
  const [videoUploadExpiresAt, setVideoUploadExpiresAt] = useState<string | null>(null);
  const [videoStatusSummary, setVideoStatusSummary] = useState<string | null>(null);
  const [videoPendingAction, setVideoPendingAction] = useState<"upload" | "status" | "attach" | null>(null);
  const [videoError, setVideoError] = useState<string | null>(null);
  const [videoSuccess, setVideoSuccess] = useState<string | null>(null);

  function updateVideoContentJson(
    patch: Record<string, unknown>,
    nextDownloadUrl: string = videoDownloadUrlInput,
    nextDownloadLabel: string = videoDownloadLabelInput
  ) {
    const parsed = parseJsonObject(contentJson) ?? {};
    const hasVideoSource =
      typeof parsed.embed_url === "string" ||
      typeof parsed.stream_id === "string";
    const base = hasVideoSource ? parsed : { ...defaultLessonTemplate("video"), ...parsed };
    const normalized = applyVideoDownloadFields(
      {
        ...base,
        ...patch
      },
      nextDownloadUrl,
      nextDownloadLabel
    );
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
      if (isTextLesson) {
        setTextBodyInput(readTextLessonBody(body.content));
      }
      if (isVideoLesson) {
        setVideoDescriptionInput(readVideoLessonDescription(body.content));
        setVideoDownloadUrlInput(readVideoDownloadUrl(body.content));
        setVideoDownloadLabelInput(readVideoDownloadLabel(body.content));
      }
      setSuccess("Saved.");
      await onRefresh();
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
      const response = await fetch(`/api/admin/lessons/${lesson.id}`, { method: "DELETE" });
      if (!response.ok) {
        const body = (await response.json().catch(() => null)) as { detail?: string } | null;
        setError(body?.detail ?? "Unable to delete lesson.");
        return;
      }
      setIsDeleteConfirmOpen(false);
      await onDeleted({ id: lesson.id, title: lesson.title });
    } catch {
      setError("Unable to delete lesson right now.");
    } finally {
      setIsDeletePending(false);
    }
  }

  async function handleGenerateUploadUrl() {
    setVideoPendingAction("upload");
    setVideoError(null);
    setVideoSuccess(null);
    setVideoStatusSummary(null);
    try {
      const response = await fetch("/api/videos/upload-url", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ provider: "cloudflare_stream" })
      });
      const body = (await response.json()) as (InstructorVideoUploadUrlRead & { detail?: string });
      if (!response.ok) {
        setVideoError(body.detail ?? "Unable to generate upload link.");
        return;
      }
      setVideoStreamId(body.stream_id);
      setVideoUploadUrl(body.upload_url);
      setVideoUploadExpiresAt(body.expires_at);
      setVideoSuccess("Upload link generated. Upload your file and then attach stream metadata.");
    } catch {
      setVideoError("Unable to generate upload link right now.");
    } finally {
      setVideoPendingAction(null);
    }
  }

  async function handleCheckVideoStatus() {
    const streamId = videoStreamId.trim();
    if (!streamId) {
      setVideoError("Stream ID is required to check status.");
      setVideoSuccess(null);
      return;
    }

    setVideoPendingAction("status");
    setVideoError(null);
    setVideoSuccess(null);
    setVideoStatusSummary(null);
    try {
      const response = await fetch(`/api/videos/${encodeURIComponent(streamId)}/status?provider=cloudflare_stream`, {
        method: "GET"
      });
      const body = (await response.json()) as (InstructorVideoStatusRead & { detail?: string });
      if (!response.ok) {
        setVideoError(body.detail ?? "Unable to fetch stream status.");
        return;
      }

      const ready = body.ready_to_stream === true ? "ready" : "processing";
      const pct = typeof body.percent_complete === "number" ? `${body.percent_complete}%` : "n/a";
      const state = body.state ?? "unknown";
      setVideoStatusSummary(`Status: ${ready} · state: ${state} · progress: ${pct}`);
      setVideoSuccess(body.ready_to_stream ? "Stream is ready to attach." : "Stream still processing.");
    } catch {
      setVideoError("Unable to fetch stream status right now.");
    } finally {
      setVideoPendingAction(null);
    }
  }

  async function handleAttachVideo() {
    const streamId = videoStreamId.trim();
    const thumbnailUrl = videoThumbnailUrl.trim();
    const durationSeconds = Number.parseInt(videoDurationSeconds, 10);

    if (!streamId || !thumbnailUrl || !Number.isFinite(durationSeconds) || durationSeconds <= 0) {
      setVideoError("Stream ID, thumbnail URL, and positive duration are required.");
      setVideoSuccess(null);
      return;
    }

    setVideoPendingAction("attach");
    setVideoError(null);
    setVideoSuccess(null);
    try {
      const response = await fetch(`/api/admin/lessons/${lesson.id}/video`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          provider: "cloudflare_stream",
          stream_id: streamId,
          thumbnail_url: thumbnailUrl,
          duration_seconds: durationSeconds,
          allow_resume: videoAllowResume
        })
      });
      const body = (await response.json()) as (AdminLessonVideoRead & { detail?: string });
      if (!response.ok) {
        setVideoError(body.detail ?? "Unable to attach stream metadata.");
        return;
      }

      setContentJson(JSON.stringify(body.content, null, 2));
      setVideoDescriptionInput(readVideoLessonDescription(body.content));
      setVideoDownloadUrlInput(readVideoDownloadUrl(body.content));
      setVideoDownloadLabelInput(readVideoDownloadLabel(body.content));
      setVideoSuccess("Video metadata attached to lesson.");
      setSuccess("Saved.");
      await onRefresh();
    } catch {
      setVideoError("Unable to attach stream metadata right now.");
    } finally {
      setVideoPendingAction(null);
    }
  }

  return (
    <form
      className="grid gap-3 rounded-xl border border-surface-200 bg-surface-50 p-3 lg:grid-cols-[minmax(0,1fr)_110px_140px_auto]"
      onSubmit={handleSave}
    >
      <div className="space-y-1 lg:col-span-4">
        <input
          type="text"
          value={title}
          onChange={(event) => setTitle(event.target.value)}
          className="w-full rounded-lg border border-surface-200 bg-white px-2.5 py-2 text-sm text-ink-900 outline-none"
          required
        />
        <p className="truncate text-xs text-ink-500">{lesson.lesson_type.toUpperCase()} lesson</p>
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
          onClick={() => {
            setIsDeleteConfirmOpen((prev) => !prev);
            setError(null);
            setSuccess(null);
          }}
          disabled={isPending || isDeletePending}
          className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-sm font-medium text-rose-700 transition hover:bg-rose-100 disabled:cursor-not-allowed disabled:opacity-70"
        >
          Delete
        </button>
      </div>

      <div className="lg:col-span-4">
        <AdminDeleteConfirmPanel
          isOpen={isDeleteConfirmOpen}
          title="Confirm lesson deletion"
          description={`Delete "${lesson.title}" permanently?`}
          onCancel={() => setIsDeleteConfirmOpen(false)}
          onConfirm={() => void handleDelete()}
          isPending={isDeletePending}
        />
      </div>

      {isTextLesson && (
        <div className="space-y-2 lg:col-span-4">
          <p className="text-xs uppercase tracking-[0.1em] text-ink-500">Lesson body</p>
          <RichTextComposer
            value={textBodyInput}
            onChange={(nextValue) => {
              setTextBodyInput(nextValue);
              const parsed = parseJsonObject(contentJson) ?? {};
              setContentJson(JSON.stringify({ ...parsed, body: nextValue }, null, 2));
            }}
            helperText="Rich text mode for text lessons. Use Advanced JSON only for complex manual edits."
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
              className="min-h-20 w-full rounded-lg border border-surface-200 bg-white px-2.5 py-2 font-mono text-xs text-ink-900 outline-none"
            />
          )}
        </div>
      )}

      {isVideoLesson && (
        <div className="space-y-2 lg:col-span-4">
          <p className="text-xs uppercase tracking-[0.1em] text-ink-500">Video description</p>
          <RichTextComposer
            value={videoDescriptionInput}
            onChange={(nextValue) => {
              setVideoDescriptionInput(nextValue);
              updateVideoContentJson({ description_html: nextValue });
            }}
            helperText="Description shown under the video player for students."
            disabled={isPending || isDeletePending}
          />
          <div className="grid gap-2 lg:grid-cols-2">
            <label className="space-y-1">
              <span className="text-xs uppercase tracking-[0.1em] text-ink-500">Download URL</span>
              <input
                type="url"
                value={videoDownloadUrlInput}
                onChange={(event) => {
                  const nextValue = event.target.value;
                  setVideoDownloadUrlInput(nextValue);
                  updateVideoContentJson(
                    { description_html: videoDescriptionInput },
                    nextValue,
                    videoDownloadLabelInput
                  );
                }}
                placeholder="https://... (PDF or MP3 link)"
                className="w-full rounded-lg border border-surface-200 bg-white px-2.5 py-2 text-sm text-ink-900 outline-none"
                disabled={isPending || isDeletePending}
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
                  updateVideoContentJson(
                    { description_html: videoDescriptionInput },
                    videoDownloadUrlInput,
                    nextValue
                  );
                }}
                placeholder={DEFAULT_VIDEO_DOWNLOAD_LABEL}
                className="w-full rounded-lg border border-surface-200 bg-white px-2.5 py-2 text-sm text-ink-900 outline-none"
                disabled={isPending || isDeletePending}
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
                  setVideoDescriptionInput(readVideoLessonDescription(parsed));
                  setVideoDownloadUrlInput(readVideoDownloadUrl(parsed));
                  setVideoDownloadLabelInput(readVideoDownloadLabel(parsed));
                }
              }}
              className="min-h-20 w-full rounded-lg border border-surface-200 bg-white px-2.5 py-2 font-mono text-xs text-ink-900 outline-none"
            />
          )}
        </div>
      )}

      {!isTextLesson && !isVideoLesson && (
        <textarea
          value={contentJson}
          onChange={(event) => setContentJson(event.target.value)}
          className="min-h-20 w-full rounded-lg border border-surface-200 bg-white px-2.5 py-2 font-mono text-xs text-ink-900 outline-none lg:col-span-4"
        />
      )}

      {isVideoLesson && (
        <div className="space-y-3 rounded-lg border border-surface-200 bg-white p-3 lg:col-span-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <p className="text-xs uppercase tracking-[0.1em] text-ink-500">Cloudflare stream</p>
              <p className="text-sm text-ink-700">
                Generate upload link, verify processing status, then attach stream metadata.
              </p>
            </div>
            <button
              type="button"
              onClick={() => void handleGenerateUploadUrl()}
              disabled={videoPendingAction !== null || isPending || isDeletePending}
              className="rounded-lg border border-surface-200 bg-surface-50 px-3 py-2 text-sm font-medium text-ink-700 transition hover:bg-surface-100 disabled:cursor-not-allowed disabled:opacity-70"
            >
              {videoPendingAction === "upload" ? "Generating..." : "Generate upload link"}
            </button>
          </div>

          <div className="grid gap-3 lg:grid-cols-[minmax(0,1fr)_auto]">
            <label className="space-y-1">
              <span className="text-xs uppercase tracking-[0.1em] text-ink-500">Stream ID</span>
              <input
                type="text"
                value={videoStreamId}
                onChange={(event) => setVideoStreamId(event.target.value)}
                className="w-full rounded-lg border border-surface-200 bg-white px-2.5 py-2 text-sm text-ink-900 outline-none"
                placeholder="Cloudflare stream id"
              />
            </label>
            <button
              type="button"
              onClick={() => void handleCheckVideoStatus()}
              disabled={videoPendingAction !== null || isPending || isDeletePending}
              className="self-end rounded-lg border border-surface-200 bg-surface-50 px-3 py-2 text-sm font-medium text-ink-700 transition hover:bg-surface-100 disabled:cursor-not-allowed disabled:opacity-70"
            >
              {videoPendingAction === "status" ? "Checking..." : "Check status"}
            </button>
          </div>

          <div className="grid gap-3 lg:grid-cols-[minmax(0,1fr)_180px_160px]">
            <label className="space-y-1">
              <span className="text-xs uppercase tracking-[0.1em] text-ink-500">Thumbnail URL</span>
              <input
                type="url"
                value={videoThumbnailUrl}
                onChange={(event) => setVideoThumbnailUrl(event.target.value)}
                className="w-full rounded-lg border border-surface-200 bg-white px-2.5 py-2 text-sm text-ink-900 outline-none"
                placeholder="https://.../thumbnail.jpg"
              />
            </label>
            <label className="space-y-1">
              <span className="text-xs uppercase tracking-[0.1em] text-ink-500">Duration (seconds)</span>
              <input
                type="number"
                min={1}
                value={videoDurationSeconds}
                onChange={(event) => setVideoDurationSeconds(event.target.value)}
                className="w-full rounded-lg border border-surface-200 bg-white px-2.5 py-2 text-sm text-ink-900 outline-none"
              />
            </label>
            <label className="flex items-center gap-2 rounded-lg border border-surface-200 bg-surface-50 px-2.5 py-2 text-sm text-ink-700">
              <input
                type="checkbox"
                checked={videoAllowResume}
                onChange={(event) => setVideoAllowResume(event.target.checked)}
                className="h-4 w-4 rounded border-surface-300"
              />
              Allow resume
            </label>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => void handleAttachVideo()}
              disabled={videoPendingAction !== null || isPending || isDeletePending}
              className="rounded-lg border border-brand-300 bg-brand-100 px-3 py-2 text-sm font-medium text-brand-700 transition hover:bg-brand-50 disabled:cursor-not-allowed disabled:opacity-70"
            >
              {videoPendingAction === "attach" ? "Attaching..." : "Attach to lesson"}
            </button>
            {videoUploadUrl && (
              <a
                href={videoUploadUrl}
                target="_blank"
                rel="noreferrer"
                className="rounded-lg border border-surface-200 bg-white px-3 py-2 text-sm font-medium text-ink-700 transition hover:bg-surface-100"
              >
                Open upload link
              </a>
            )}
          </div>

          {videoUploadExpiresAt && (
            <p className="text-xs text-ink-500">Upload link expires at: {new Date(videoUploadExpiresAt).toLocaleString()}</p>
          )}
          {videoStatusSummary && <p className="text-xs text-ink-600">{videoStatusSummary}</p>}
          {videoError && <p className="text-xs text-rose-700">{videoError}</p>}
          {videoSuccess && <p className="text-xs text-brand-700">{videoSuccess}</p>}
        </div>
      )}

      {(error || success) && (
        <div className="lg:col-span-4">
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
  onDeleted: (deletedQuiz: { id: string; title: string }) => Promise<void> | void;
};

function QuizRow({ quiz, onRefresh, onDeleted }: QuizRowProps) {
  const [title, setTitle] = useState(quiz.title);
  const [orderIndex, setOrderIndex] = useState(String(quiz.order_index));
  const [isRequired, setIsRequired] = useState(quiz.is_required);
  const [contentJson, setContentJson] = useState(JSON.stringify(quiz.content, null, 2));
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
      setIsDeleteConfirmOpen(false);
      await onDeleted({ id: quiz.id, title: quiz.title });
    } catch {
      setError("Unable to delete quiz right now.");
    } finally {
      setIsDeletePending(false);
    }
  }

  return (
    <form
      className="grid gap-3 rounded-xl border border-surface-200 bg-surface-50 p-3 lg:grid-cols-[minmax(0,1fr)_110px_140px_auto]"
      onSubmit={handleSave}
    >
      <div className="space-y-1 lg:col-span-4">
        <input
          type="text"
          value={title}
          onChange={(event) => setTitle(event.target.value)}
          className="w-full rounded-lg border border-surface-200 bg-white px-2.5 py-2 text-sm text-ink-900 outline-none"
          required
        />
        <p className="truncate text-xs text-ink-500">Quiz item</p>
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
          onClick={() => {
            setIsDeleteConfirmOpen((prev) => !prev);
            setError(null);
            setSuccess(null);
          }}
          disabled={isPending || isDeletePending}
          className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-sm font-medium text-rose-700 transition hover:bg-rose-100 disabled:cursor-not-allowed disabled:opacity-70"
        >
          Delete
        </button>
      </div>

      <div className="lg:col-span-4">
        <AdminDeleteConfirmPanel
          isOpen={isDeleteConfirmOpen}
          title="Confirm quiz deletion"
          description={`Delete "${quiz.title}" permanently?`}
          onCancel={() => setIsDeleteConfirmOpen(false)}
          onConfirm={() => void handleDelete()}
          isPending={isDeletePending}
        />
      </div>

      <textarea
        value={contentJson}
        onChange={(event) => setContentJson(event.target.value)}
        className="min-h-20 w-full rounded-lg border border-surface-200 bg-white px-2.5 py-2 font-mono text-xs text-ink-900 outline-none lg:col-span-4"
      />

      {(error || success) && (
        <div className="lg:col-span-4">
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
  if (!title) {
    return null;
  }
  return {
    course_id: courseId,
    title
  };
}

function toLessonCreatePayload(sectionId: string, state: LessonCreateForm): InternalAdminLessonCreateRequest | null {
  const title = state.title.trim();
  const content = parseJsonObject(state.content_json);
  if (!title || !content) {
    return null;
  }
  return {
    section_id: sectionId,
    title,
    lesson_type: state.lesson_type,
    is_required: state.is_required,
    content
  };
}

function toQuizCreatePayload(sectionId: string, state: QuizCreateForm): InternalAdminQuizCreateRequest | null {
  const title = state.title.trim();
  const content = parseJsonObject(state.content_json);
  if (!title || !content) {
    return null;
  }
  return {
    section_id: sectionId,
    title,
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

function defaultLessonTemplate(type: InternalAdminLessonType): Record<string, unknown> {
  if (type === "video") {
    return { embed_url: VIDEO_DRAFT_PLACEHOLDER_URL };
  }
  return { body: "<p>Lesson content</p>" };
}

function defaultQuizTemplate(): Record<string, unknown> {
  return {
    questions: [
      {
        id: "00000000-0000-0000-0000-000000000001",
        type: "multiple_choice",
        question: "Sample question?",
        options: ["Option A", "Option B"],
        allow_multiple: false,
        correct_answer: "Option A"
      }
    ],
    passing_score: 70
  };
}

function createEmptyQuizDraftQuestion(): QuizDraftQuestion {
  return {
    id: crypto.randomUUID(),
    prompt: "",
    allowMultiple: false,
    options: ["Option A", "Option B"],
    correctAnswers: ["Option A"],
  };
}

function normalizeQuizQuestionId(rawId: string): string {
  const candidate = rawId.trim();
  return UUID_LIKE_PATTERN.test(candidate) ? candidate : crypto.randomUUID();
}

function clampPassingScore(value: number): number {
  return Math.min(Math.max(Math.trunc(value), 0), 100);
}

function parsePassingScoreInput(value: string): number {
  const parsed = Number.parseInt(value, 10);
  if (!Number.isFinite(parsed)) {
    return 70;
  }
  return clampPassingScore(parsed);
}

function parseTimeLimitInput(value: string): number | null {
  const parsed = Number.parseInt(value, 10);
  if (!Number.isFinite(parsed) || parsed <= 0) {
    return null;
  }
  return parsed;
}

function quizOptionLabel(index: number): string {
  const ascii = 65 + index;
  if (ascii <= 90) {
    return `Option ${String.fromCharCode(ascii)}`;
  }
  return `Option ${index + 1}`;
}

function normalizeQuizOption(rawOption: string, index: number): string {
  const normalized = rawOption.trim();
  return normalized || quizOptionLabel(index);
}

function normalizeQuizDraftQuestion(question: QuizDraftQuestion): QuizDraftQuestion {
  const rawOptions = [...question.options];
  while (rawOptions.length < 2) {
    rawOptions.push("");
  }

  const normalizedOptions = rawOptions.map((option, index) => normalizeQuizOption(option, index));

  const dedupedAnswers = Array.from(
    new Set(
      question.correctAnswers
        .map((answer) => answer.trim())
        .filter((answer) => normalizedOptions.includes(answer))
    )
  );

  const nextCorrectAnswers =
    dedupedAnswers.length > 0 ? dedupedAnswers : [normalizedOptions[0]];
  const finalCorrectAnswers = question.allowMultiple
    ? nextCorrectAnswers
    : [nextCorrectAnswers[0]];

  return {
    ...question,
    options: rawOptions,
    correctAnswers: finalCorrectAnswers,
  };
}

function serializeQuizQuestion(question: QuizDraftQuestion, index: number): Record<string, unknown> {
  const normalized = normalizeQuizDraftQuestion(question);
  const options = normalized.options.map((option, optionIndex) => normalizeQuizOption(option, optionIndex));
  const prompt = normalized.prompt.trim() || `Question ${index + 1}`;
  const correctAnswer = normalized.allowMultiple ? normalized.correctAnswers : normalized.correctAnswers[0];

  return {
    id: normalized.id,
    type: "multiple_choice",
    question: prompt,
    options,
    allow_multiple: normalized.allowMultiple,
    correct_answer: correctAnswer,
  };
}

function buildQuizContent(
  questions: QuizDraftQuestion[],
  passingScoreInput: string,
  timeLimitInput: string
): Record<string, unknown> {
  const normalizedQuestions = questions.length > 0 ? questions : [createEmptyQuizDraftQuestion()];
  const timeLimitSeconds = parseTimeLimitInput(timeLimitInput);
  const payload: Record<string, unknown> = {
    questions: normalizedQuestions.map(serializeQuizQuestion),
    passing_score: parsePassingScoreInput(passingScoreInput),
  };
  if (timeLimitSeconds) {
    payload.time_limit_seconds = timeLimitSeconds;
  }
  return payload;
}

function parseQuizDraftQuestions(content: Record<string, unknown>): QuizDraftQuestion[] | null {
  const questions = content.questions;
  if (!Array.isArray(questions) || questions.length === 0) {
    return null;
  }

  const parsed: QuizDraftQuestion[] = [];
  for (const question of questions) {
    if (typeof question !== "object" || question === null || Array.isArray(question)) {
      continue;
    }
    const entry = question as Record<string, unknown>;
    const id = typeof entry.id === "string" ? normalizeQuizQuestionId(entry.id) : crypto.randomUUID();
    const prompt = typeof entry.question === "string" ? entry.question : "";
    const allowMultiple = entry.allow_multiple === true;
    const rawOptions = Array.isArray(entry.options)
      ? entry.options.filter((option): option is string => typeof option === "string")
      : [];
    const options = rawOptions.length > 0 ? rawOptions : ["Option A", "Option B"];

    const rawCorrect = entry.correct_answer;
    const correctAnswers = Array.isArray(rawCorrect)
      ? rawCorrect.filter((answer): answer is string => typeof answer === "string")
      : typeof rawCorrect === "string"
      ? [rawCorrect]
      : [];

    parsed.push(
      normalizeQuizDraftQuestion({
        id,
        prompt,
        allowMultiple,
        options,
        correctAnswers,
      })
    );
  }

  return parsed.length > 0 ? parsed : null;
}

function readContentString(content: Record<string, unknown>, key: string): string {
  const value = content[key];
  return typeof value === "string" ? value : "";
}

function readContentNumber(content: Record<string, unknown>, key: string): number | null {
  const value = content[key];
  return typeof value === "number" && Number.isFinite(value) ? value : null;
}

function readContentBoolean(content: Record<string, unknown>, key: string): boolean | null {
  const value = content[key];
  return typeof value === "boolean" ? value : null;
}
