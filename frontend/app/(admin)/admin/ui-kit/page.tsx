import { Card } from "@/components/Card";
import {
  IconChevron,
  IconPencil,
  IconTrash
} from "@/components/admin/AdminCrudLayout";
import { WorkspaceHeader } from "@/components/WorkspaceHeader";
import { AUTH_ROLES } from "@/lib/auth";
import { requireServerSession } from "@/lib/auth-server";

export default function AdminUiKitPage() {
  requireServerSession({ allowedRoles: [AUTH_ROLES.ADMIN] });

  return (
    <div className="space-y-6">
      <WorkspaceHeader
        eyebrow="Admin UI kit"
        title="Component gallery"
        description="Reference page for tables, actions, and compact edit patterns."
      />

      <Card>
        <h3 className="text-lg font-semibold text-ink-900">Compact row pattern</h3>
        <p className="mt-1 text-sm text-ink-500">Summary first. Edit expands only when needed.</p>
        <div className="mt-3 rounded-xl border border-surface-200 bg-surface-50 p-3">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-sm font-semibold text-ink-900">student@example.com</p>
              <p className="text-xs text-ink-500">student · active · 8f2c51a0</p>
            </div>
            <div className="flex items-center gap-2">
              <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-surface-200 bg-white text-ink-700">
                <IconPencil />
              </span>
              <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-surface-200 bg-white text-ink-700">
                <IconChevron expanded />
              </span>
              <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-rose-200 bg-rose-50 text-rose-700">
                <IconTrash />
              </span>
            </div>
          </div>
        </div>
      </Card>

      <Card>
        <h3 className="text-lg font-semibold text-ink-900">Usage</h3>
        <ul className="mt-2 space-y-1 text-sm text-ink-600">
          <li>- Use this page to pick interaction styles before implementation.</li>
          <li>- Ask by component name and target screen (example: "compact row for admin users").</li>
          <li>- Keep CTA copy short and direct for admin operations.</li>
        </ul>
      </Card>
    </div>
  );
}
