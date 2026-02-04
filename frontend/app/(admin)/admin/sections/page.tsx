import { Card } from "@/components/Card";
import { AdminSectionsManager } from "@/components/admin/AdminSectionsManager";
import { PageState } from "@/components/PageState";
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
    <div className="space-y-8">
      <header className="space-y-2">
        <h2 className="text-3xl font-semibold text-ink-900">Sections</h2>
        <p className="text-sm text-ink-500">Manage module structure by course with explicit ordering controls.</p>
      </header>

      <Card>
        <AdminSectionsManager initialData={payload} />
      </Card>
    </div>
  );
}

