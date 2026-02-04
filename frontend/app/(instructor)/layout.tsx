import { RoleShell } from "@/components/RoleShell";
import { AUTH_ROLES } from "@/lib/auth";
import { requireServerSession } from "@/lib/auth-server";

export default function InstructorLayout({ children }: { children: React.ReactNode }) {
  const session = requireServerSession({ allowedRoles: [AUTH_ROLES.INSTRUCTOR] });

  return (
    <RoleShell
      title="Instructor studio"
      subtitle="Instructor"
      currentUserId={session.userId}
      currentRole={session.role}
      profileHref="/instructor/profile"
      searchPlaceholder="Search assigned courses..."
      primaryAction={{ href: "/instructor/courses", label: "Review courses" }}
      roleDescription="Monitor assigned courses and review lesson readiness from one place."
      links={[
        {
          href: "/instructor/dashboard",
          label: "Overview",
          description: "Teaching metrics and blockers"
        },
        {
          href: "/instructor/courses",
          label: "Assigned courses",
          description: "Read-only course health"
        }
      ]}
    >
      {children}
    </RoleShell>
  );
}
