import { RoleShell } from "@/components/RoleShell";
import { AUTH_ROLES } from "@/lib/auth";
import { requireServerSession } from "@/lib/auth-server";

export default function InstructorLayout({ children }: { children: React.ReactNode }) {
  requireServerSession({ allowedRoles: [AUTH_ROLES.INSTRUCTOR] });

  return (
    <RoleShell
      title="Instructor workspace"
      subtitle="Instructor"
      links={[
        { href: "/instructor/dashboard", label: "Dashboard" },
        { href: "/instructor/courses", label: "Courses" }
      ]}
    >
      {children}
    </RoleShell>
  );
}
