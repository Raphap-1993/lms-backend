import { Card } from "@/components/Card";
import { listUsers } from "@/lib/api";

export default async function AdminUsersPage() {
  const users = await listUsers();

  return (
    <div className="space-y-8">
      <header className="space-y-2">
        <h2 className="text-3xl font-semibold text-ink-900">Users</h2>
        <p className="text-sm text-ink-500">Read-only user directory.</p>
      </header>

      <Card>
        <div className="grid gap-3 text-sm text-ink-700">
          {users.length === 0 && <p className="text-sm text-ink-500">No users found.</p>}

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
    </div>
  );
}
