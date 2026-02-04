import { AdminCoursesManager } from "@/components/admin/AdminCoursesManager";
import { Card } from "@/components/Card";
import { PageState } from "@/components/PageState";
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
    <div className="space-y-8">
      <header className="space-y-2">
        <h2 className="text-3xl font-semibold text-ink-900">Courses</h2>
        <p className="text-sm text-ink-500">Create, update metadata, and control publication status by course.</p>
      </header>

      <Card>
        <AdminCoursesManager initialData={payload} />
      </Card>
    </div>
  );
}
