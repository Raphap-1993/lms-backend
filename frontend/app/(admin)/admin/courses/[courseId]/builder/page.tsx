import { Card } from "@/components/Card";
import { CourseBuilderWorkspace } from "@/components/admin/CourseBuilderWorkspace";
import { PageState } from "@/components/PageState";
import { WorkspaceHeader } from "@/components/WorkspaceHeader";
import {
  BackendApiError,
  getInternalAdminCourse,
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
  const fallbackCourseTitle = searchParams?.title?.trim() || null;

  try {
    const [courseResult, sectionsResult, lessonsResult, quizzesResult] = await Promise.allSettled([
      getInternalAdminCourse(courseId),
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

    const course = resolveCourseResult(courseResult);
    const sections = resolveSectionsResult(sectionsResult, courseId);
    const lessons = resolveLessonsResult(lessonsResult, courseId);
    const quizzes = resolveQuizzesResult(quizzesResult, courseId);
    const courseTitle = course.title || fallbackCourseTitle;

    return (
      <div className="space-y-6">
        <WorkspaceHeader eyebrow="Admin course" title="Edit content" description="Sections, lessons, and quizzes." />
        <Card>
          <div className="min-w-0 overflow-x-auto">
            <CourseBuilderWorkspace
              courseId={courseId}
              courseTitle={courseTitle}
              initialCourse={course}
              initialTab={initialTab}
              initialSections={sections}
              initialLessons={lessons}
              initialQuizzes={quizzes}
            />
          </div>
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

function resolveCourseResult(
  result: PromiseSettledResult<Awaited<ReturnType<typeof getInternalAdminCourse>>>
) {
  if (result.status === "fulfilled") {
    return result.value;
  }
  throw result.reason;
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
