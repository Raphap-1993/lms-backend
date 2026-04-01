import { Card } from "@/components/Card";
import { WorkspaceHeader } from "@/components/WorkspaceHeader";
import { AdminSettingsManager } from "@/components/admin/AdminSettingsManager";
import { PageState } from "@/components/PageState";
import { getInternalAdminIntegrationsSettings } from "@/lib/api";
import { AUTH_ROLES } from "@/lib/auth";
import { requireServerSession } from "@/lib/auth-server";
import { resolvePageErrorCopy } from "@/lib/error-copy";

export default async function AdminSettingsPage() {
  requireServerSession({ allowedRoles: [AUTH_ROLES.ADMIN] });

  try {
    const payload = await getInternalAdminIntegrationsSettings();
    return (
      <div className="space-y-6">
        <WorkspaceHeader
          eyebrow="Admin settings"
          title="Settings"
          description="Manage secure Cloudflare video operations for admin builder and LMS playback."
        />
        <Card>
          <div className="min-w-0 overflow-x-auto">
            <AdminSettingsManager initialData={payload} />
          </div>
        </Card>
      </div>
    );
  } catch (error) {
    const copy = resolvePageErrorCopy(error, {
      title: "Settings unavailable",
      fallbackDescription: "We could not load integration settings right now."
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
}
