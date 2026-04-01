import { Card } from "@/components/Card";
import { AdminSectionsManager } from "@/components/admin/AdminSectionsManager";
import { PageState } from "@/components/PageState";
import { WorkspaceHeader } from "@/components/WorkspaceHeader";
import { listInternalAdminSections } from "@/lib/api";
import { AUTH_ROLES } from "@/lib/auth";
import { requireServerSession } from "@/lib/auth-server";
import { resolvePageErrorCopy } from "@/lib/error-copy";

export default async function AdminSectionsPage({
  searchParams
}: {
  searchParams?: { q?: string; course_id?: string };
}) {
  requireServerSession({ allowedRoles: [AUTH_ROLES.ADMIN] });

  let payload: Awaited<ReturnType<typeof listInternalAdminSections>>;
  try {
    payload = await listInternalAdminSections({
      page: 1,
      pageSize: 20,
      query: searchParams?.q ?? null,
      courseId: searchParams?.course_id ?? null
    });
  } catch (error) {
    const copy = resolvePageErrorCopy(error, {
      title: "Sections unavailable",
      fallbackDescription: "We could not load section operations right now."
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
        eyebrow="Admin sections"
        title="Sections"
        description="Manage module structure by course with explicit ordering controls."
      />

      <Card>
        <div className="min-w-0 overflow-x-auto">
          <AdminSectionsManager initialData={payload} />
        </div>
      </Card>
    </div>
  );
}
