import { Card } from "@/components/Card";
import { PageState } from "@/components/PageState";
import { UserProfileForm } from "@/components/UserProfileForm";
import { getUserById } from "@/lib/api";
import { AUTH_ROLES } from "@/lib/auth";
import { requireServerSession } from "@/lib/auth-server";
import { resolvePageErrorCopy } from "@/lib/error-copy";

export default async function InstructorProfilePage() {
  const session = requireServerSession({ allowedRoles: [AUTH_ROLES.INSTRUCTOR] });

  try {
    const user = await getUserById(session.userId);
    return (
      <Card>
        <h2 className="text-2xl font-semibold text-ink-900">My profile</h2>
        <p className="mt-2 text-sm text-ink-500">Update your account details for the instructor workspace.</p>
        <div className="mt-5">
          <UserProfileForm initialEmail={user.email} roleLabel="Instructor" />
        </div>
      </Card>
    );
  } catch (error) {
    const copy = resolvePageErrorCopy(error, {
      title: "Profile unavailable",
      fallbackDescription: "We could not load your profile right now."
    });

    return (
      <PageState
        title={copy.title}
        description={copy.description}
        tone="error"
        action={{ href: "/instructor/dashboard", label: "Back to dashboard" }}
      />
    );
  }
}
