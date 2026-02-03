import { Card } from "@/components/Card";
import { PageState } from "@/components/PageState";
import { listUsers } from "@/lib/api";
import { resolvePageErrorCopy } from "@/lib/error-copy";

export default async function AdminUsersPage() {
  let users: Awaited<ReturnType<typeof listUsers>>;
  try {
    users = await listUsers();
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
        <p className="text-sm text-ink-500">Read-only user directory.</p>
      </header>

      {users.length === 0 ? (
        <PageState
          title="No users found"
          description="There are no users available to display yet."
          action={{ href: "/admin/dashboard", label: "Back to dashboard" }}
        />
      ) : (
        <Card>
          <div className="grid gap-3 text-sm text-ink-700">
            {users.map((user) => (
              <div
                key={user.id}
                className="grid gap-1 rounded-xl border border-surface-200 px-4 py-3 sm:grid-cols-[1fr_auto_auto] sm:items-center sm:gap-4"
              >
                <div>
                  <p className="font-medium text-ink-900">{user.email}</p>
                  <p className="text-xs text-ink-500">ID: {user.id}</p>
                </div>
                <p className="text-xs text-ink-500">Created: {new Date(user.created_at).toLocaleDateString()}</p>
                <p className="text-xs font-medium text-ink-700">{user.is_active ? "Active" : "Inactive"}</p>
              </div>
            ))}
          </div>
        </Card>
      )}
    </div>
  );
}
