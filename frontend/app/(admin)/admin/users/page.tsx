import { AdminUsersManager } from "@/components/admin/AdminUsersManager";
import { Card } from "@/components/Card";
import { PageState } from "@/components/PageState";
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
    <div className="space-y-8">
      <header className="space-y-2">
        <h2 className="text-3xl font-semibold text-ink-900">Users</h2>
        <p className="text-sm text-ink-500">Create, update role, and manage activation status by account.</p>
      </header>

      <Card>
        <AdminUsersManager initialUsers={payload.users} />
      </Card>
    </div>
  );
}
