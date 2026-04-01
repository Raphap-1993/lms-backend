import { Card } from "@/components/Card";
import { AdminLessonsManager } from "@/components/admin/AdminLessonsManager";
import { PageState } from "@/components/PageState";
import { WorkspaceHeader } from "@/components/WorkspaceHeader";
import { listInternalAdminLessons } from "@/lib/api";
import { AUTH_ROLES } from "@/lib/auth";
import { requireServerSession } from "@/lib/auth-server";
import { resolvePageErrorCopy } from "@/lib/error-copy";

export default async function AdminLessonsPage({
  searchParams
}: {
  searchParams?: { q?: string; course_id?: string; section_id?: string; lesson_type?: "video" | "text" | "quiz" };
}) {
  requireServerSession({ allowedRoles: [AUTH_ROLES.ADMIN] });

  let payload: Awaited<ReturnType<typeof listInternalAdminLessons>>;
  try {
    payload = await listInternalAdminLessons({
      page: 1,
      pageSize: 20,
      query: searchParams?.q ?? null,
      courseId: searchParams?.course_id ?? null,
      sectionId: searchParams?.section_id ?? null,
      lessonType: searchParams?.lesson_type ?? null
    });
  } catch (error) {
    const copy = resolvePageErrorCopy(error, {
      title: "Lessons unavailable",
      fallbackDescription: "We could not load lesson operations right now."
    });

    return (
      <PageState
        title={copy.title}
        description={copy.description}
        tone="error"
        action={{ href: "/admin/dashboard", label: "Back to dashboard" }}
      />
    );
  }

  return (
    <div className="space-y-6">
      <WorkspaceHeader
        eyebrow="Admin lessons"
        title="Lessons"
        description="Manage lesson sequencing, required flags, and structured content payloads."
      />

      <Card>
        <div className="min-w-0 overflow-x-auto">
          <AdminLessonsManager initialData={payload} />
        </div>
      </Card>
    </div>
  );
}
