import { AdminUsersManager } from "@/components/admin/AdminUsersManager";
import { Card } from "@/components/Card";
import { PageState } from "@/components/PageState";
import { WorkspaceHeader } from "@/components/WorkspaceHeader";
import { listInternalAdminUsers } from "@/lib/api";
import { AUTH_ROLES } from "@/lib/auth";
import { requireServerSession } from "@/lib/auth-server";
import { resolvePageErrorCopy } from "@/lib/error-copy";

export default async function AdminUsersPage() {
  requireServerSession({ allowedRoles: [AUTH_ROLES.ADMIN] });

  let payload: Awaited<ReturnType<typeof listInternalAdminUsers>>;
  try {
    payload = await listInternalAdminUsers();
  } catch (error) {
    const copy = resolvePageErrorCopy(error, {
      title: "Users unavailable",
      fallbackDescription: "We could not load the user directory right now."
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
        eyebrow="Admin users"
        title="Users"
        description="Create, update role, and manage activation status by account."
      />

      <Card>
        <div className="min-w-0 overflow-x-auto">
          <AdminUsersManager initialData={payload} />
        </div>
      </Card>
    </div>
  );
}
