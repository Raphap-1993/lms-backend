import { RoleShell } from "@/components/RoleShell";
import { AUTH_ROLES } from "@/lib/auth";
import { requireServerSession } from "@/lib/auth-server";

export default function StudentLayout({ children }: { children: React.ReactNode }) {
  const session = requireServerSession({ allowedRoles: [AUTH_ROLES.STUDENT] });

  return (
    <RoleShell
      title="Student sanctuary"
      subtitle="Student"
      currentUserId={session.userId}
      currentRole={session.role}
      profileHref="/dashboard/profile"
      searchPlaceholder="Search my courses..."
      primaryAction={{ href: "/courses", label: "Resume learning" }}
      roleDescription="Track your progress, open curriculum quickly, and continue your next lesson."
      links={[
        {
          href: "/dashboard",
          label: "Overview",
          description: "Progress, activity, next step"
        },
        {
          href: "/courses",
          label: "My courses",
          description: "Curriculum and lesson access"
        }
      ]}
    >
      {children}
    </RoleShell>
  );
}
