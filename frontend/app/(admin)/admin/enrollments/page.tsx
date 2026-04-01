import { Card } from "@/components/Card";
import { AdminEnrollmentsManager } from "@/components/admin/AdminEnrollmentsManager";
import { PageState } from "@/components/PageState";
import { WorkspaceHeader } from "@/components/WorkspaceHeader";
import { listInternalAdminEnrollments } from "@/lib/api";
import { AUTH_ROLES } from "@/lib/auth";
import { requireServerSession } from "@/lib/auth-server";
import { resolvePageErrorCopy } from "@/lib/error-copy";

export default async function AdminEnrollmentsPage({
  searchParams
}: {
  searchParams?: { q?: string; user_id?: string; course_id?: string; is_active?: string };
}) {
  requireServerSession({ allowedRoles: [AUTH_ROLES.ADMIN] });

  const isActiveFilter =
    searchParams?.is_active === "true"
      ? true
      : searchParams?.is_active === "false"
      ? false
      : null;

  let payload: Awaited<ReturnType<typeof listInternalAdminEnrollments>>;
  try {
    payload = await listInternalAdminEnrollments({
      page: 1,
      pageSize: 20,
      query: searchParams?.q ?? null,
      userId: searchParams?.user_id ?? null,
      courseId: searchParams?.course_id ?? null,
      isActive: isActiveFilter
    });
  } catch (error) {
    const copy = resolvePageErrorCopy(error, {
      title: "Enrollments unavailable",
      fallbackDescription: "We could not load enrollment operations right now."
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
        eyebrow="Admin enrollments"
        title="Enrollments"
        description="Manage learner access by user, course, and activation status."
      />

      <Card>
        <div className="min-w-0 overflow-x-auto">
          <AdminEnrollmentsManager initialData={payload} />
        </div>
      </Card>
    </div>
  );
}
