import { Card } from "@/components/Card";
import { CourseBuilderWorkspace } from "@/components/admin/CourseBuilderWorkspace";
import { PageState } from "@/components/PageState";
import { WorkspaceHeader } from "@/components/WorkspaceHeader";
import { listInternalAdminLessons, listInternalAdminQuizzes, listInternalAdminSections } from "@/lib/api";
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
    const [sections, lessons, quizzes] = await Promise.all([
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

    return (
      <div className="space-y-6">
        <WorkspaceHeader
          eyebrow="Admin course builder"
          title="Build curriculum"
          description="Guided workspace to compose sections, lessons, and quizzes under one course context."
        />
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
