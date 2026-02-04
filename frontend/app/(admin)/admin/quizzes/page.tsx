import { Card } from "@/components/Card";
import { PageState } from "@/components/PageState";
import { AdminQuizzesManager } from "@/components/admin/AdminQuizzesManager";
import { listInternalAdminQuizzes } from "@/lib/api";
import { AUTH_ROLES } from "@/lib/auth";
import { requireServerSession } from "@/lib/auth-server";
import { resolvePageErrorCopy } from "@/lib/error-copy";

export default async function AdminQuizzesPage({
  searchParams
}: {
  searchParams?: { q?: string; course_id?: string; section_id?: string };
}) {
  requireServerSession({ allowedRoles: [AUTH_ROLES.ADMIN] });

  let payload: Awaited<ReturnType<typeof listInternalAdminQuizzes>>;
  try {
    payload = await listInternalAdminQuizzes({
      page: 1,
      pageSize: 20,
      query: searchParams?.q ?? null,
      courseId: searchParams?.course_id ?? null,
      sectionId: searchParams?.section_id ?? null
    });
  } catch (error) {
    const copy = resolvePageErrorCopy(error, {
      title: "Quizzes unavailable",
      fallbackDescription: "We could not load quiz operations right now."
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
        <h2 className="text-3xl font-semibold text-ink-900">Quizzes</h2>
        <p className="text-sm text-ink-500">Manage quiz authoring separately from generic lessons with paginated controls.</p>
      </header>

      <Card>
        <AdminQuizzesManager initialData={payload} />
      </Card>
    </div>
  );
}
