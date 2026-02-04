import { Card } from "@/components/Card";
import { CourseBuilderWorkspace } from "@/components/admin/CourseBuilderWorkspace";
import { PageState } from "@/components/PageState";
import { WorkspaceHeader } from "@/components/WorkspaceHeader";
import {
  BackendApiError,
  listInternalAdminLessons,
  listInternalAdminQuizzes,
  listInternalAdminSections
} from "@/lib/api";
import { AUTH_ROLES } from "@/lib/auth";
import { requireServerSession } from "@/lib/auth-server";
import { resolvePageErrorCopy } from "@/lib/error-copy";

type BuilderTab = "sections" | "lessons" | "quizzes";

export default async function AdminCourseBuilderPage({
  params,
  searchParams
}: {
  params: { courseId: string };
  searchParams?: { title?: string; tab?: string };
}) {
  requireServerSession({ allowedRoles: [AUTH_ROLES.ADMIN] });

  const courseId = params.courseId;
  const initialTab = toInitialTab(searchParams?.tab);
  const courseTitle = searchParams?.title?.trim() || null;

  try {
    const [sectionsResult, lessonsResult, quizzesResult] = await Promise.allSettled([
      listInternalAdminSections({
        page: 1,
        pageSize: 10,
        courseId
      }),
      listInternalAdminLessons({
        page: 1,
        pageSize: 10,
        courseId
      }),
      listInternalAdminQuizzes({
        page: 1,
        pageSize: 10,
        courseId
      })
    ]);

    const sections = resolveSectionsResult(sectionsResult, courseId);
    const lessons = resolveLessonsResult(lessonsResult, courseId);
    const quizzes = resolveQuizzesResult(quizzesResult, courseId);

    return (
      <div className="space-y-6">
        <WorkspaceHeader eyebrow="Admin course" title="Edit content" description="Sections, lessons, and quizzes." />
        <Card>
          <CourseBuilderWorkspace
            courseId={courseId}
            courseTitle={courseTitle}
            initialTab={initialTab}
            initialSections={sections}
            initialLessons={lessons}
            initialQuizzes={quizzes}
          />
        </Card>
      </div>
    );
  } catch (error) {
    const copy = resolvePageErrorCopy(error, {
      title: "Course builder unavailable",
      fallbackDescription: "We could not load curriculum operations for this course right now."
    });

    return (
      <PageState
        title={copy.title}
        description={copy.description}
        tone="error"
        action={{ href: "/admin/courses", label: "Back to courses" }}
      />
    );
  }
}

function toInitialTab(value?: string): BuilderTab {
  if (value === "lessons") {
    return "lessons";
  }
  if (value === "quizzes") {
    return "quizzes";
  }
  return "sections";
}

function resolveSectionsResult(
  result: PromiseSettledResult<Awaited<ReturnType<typeof listInternalAdminSections>>>,
  courseId: string
) {
  if (result.status === "fulfilled") {
    return result.value;
  }
  throwIfProtectedError(result.reason);
  return {
    contract_version: "internal-v1" as const,
    page: 1,
    page_size: 10,
    total_items: 0,
    total_pages: 1,
    query: null,
    course_id: courseId,
    sections: []
  };
}

function resolveLessonsResult(
  result: PromiseSettledResult<Awaited<ReturnType<typeof listInternalAdminLessons>>>,
  courseId: string
) {
  if (result.status === "fulfilled") {
    return result.value;
  }
  throwIfProtectedError(result.reason);
  return {
    contract_version: "internal-v1" as const,
    page: 1,
    page_size: 10,
    total_items: 0,
    total_pages: 1,
    query: null,
    section_id: null,
    course_id: courseId,
    lesson_type: null,
    lessons: []
  };
}

function resolveQuizzesResult(
  result: PromiseSettledResult<Awaited<ReturnType<typeof listInternalAdminQuizzes>>>,
  courseId: string
) {
  if (result.status === "fulfilled") {
    return result.value;
  }
  throwIfProtectedError(result.reason);
  return {
    contract_version: "internal-v1" as const,
    page: 1,
    page_size: 10,
    total_items: 0,
    total_pages: 1,
    query: null,
    section_id: null,
    course_id: courseId,
    quizzes: []
  };
}

function throwIfProtectedError(error: unknown): void {
  if (error instanceof BackendApiError && (error.status === 401 || error.status === 403)) {
    throw error;
  }
}
