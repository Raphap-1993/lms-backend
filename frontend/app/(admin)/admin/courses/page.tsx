import { AdminCoursesManager } from "@/components/admin/AdminCoursesManager";
import { Card } from "@/components/Card";
import { PageState } from "@/components/PageState";
import { WorkspaceHeader } from "@/components/WorkspaceHeader";
import { listInternalAdminCourses } from "@/lib/api";
import { AUTH_ROLES } from "@/lib/auth";
import { requireServerSession } from "@/lib/auth-server";
import { resolvePageErrorCopy } from "@/lib/error-copy";

export default async function AdminCoursesPage({
  searchParams
}: {
  searchParams?: { q?: string };
}) {
  requireServerSession({ allowedRoles: [AUTH_ROLES.ADMIN] });

  let payload: Awaited<ReturnType<typeof listInternalAdminCourses>>;
  try {
    payload = await listInternalAdminCourses({
      page: 1,
      pageSize: 20,
      query: searchParams?.q ?? null
    });
  } catch (error) {
    const copy = resolvePageErrorCopy(error, {
      title: "Courses unavailable",
      fallbackDescription: "We could not load the course catalog right now."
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
        eyebrow="Admin courses"
        title="Courses"
        description="Create, update metadata, and control publication status by course."
      />

      <Card>
        <div className="min-w-0 overflow-x-auto">
          <AdminCoursesManager initialData={payload} />
        </div>
      </Card>
    </div>
  );
}
