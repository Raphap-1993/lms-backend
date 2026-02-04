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
        },
        {
          href: "/instructor/profile",
          label: "My profile",
          description: "Email and password settings"
        }
      ]}
      quickLinks={[
        {
          href: "/instructor/courses",
          label: "Review content",
          description: "Check blocked and missing lessons"
        }
      ]}
    >
      {children}
    </RoleShell>
  );
}
