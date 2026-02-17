import Link from "next/link";

import { Card } from "@/components/Card";
import { PageState } from "@/components/PageState";
import { UserProfileForm } from "@/components/UserProfileForm";
import { buttonVariants } from "@/components/ui/button";
import { getUserById } from "@/lib/api";
import { AUTH_ROLES } from "@/lib/auth";
import { requireServerSession } from "@/lib/auth-server";
import { resolvePageErrorCopy } from "@/lib/error-copy";

export default async function StudentProfilePage() {
  const session = requireServerSession({ allowedRoles: [AUTH_ROLES.STUDENT] });

  try {
    const user = await getUserById(session.userId);
    return (
      <Card className="rounded-[24px] border-[#c5ddd0] bg-white p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="text-2xl font-semibold text-[#173f35]">My profile</h2>
            <p className="mt-1 text-sm text-[#61796d]">Update your account details for the student workspace.</p>
          </div>
          <Link href="/dashboard" className={buttonVariants({ variant: "aya-soft", size: "sm" })}>
            Back to dashboard
          </Link>
        </div>
        <div className="mt-5">
          <UserProfileForm initialEmail={user.email} roleLabel="Student" />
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
        action={{ href: "/dashboard", label: "Back to dashboard" }}
      />
    );
  }
}
