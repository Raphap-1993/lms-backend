import { RoleShell } from "@/components/RoleShell";
import { AUTH_ROLES } from "@/lib/auth";
import { requireServerSession } from "@/lib/auth-server";

export default function StudentLayout({ children }: { children: React.ReactNode }) {
  requireServerSession({ allowedRoles: [AUTH_ROLES.STUDENT] });

  return (
    <RoleShell
      title="Student sanctuary"
      subtitle="Student"
      links={[
        { href: "/dashboard", label: "Dashboard" },
        { href: "/courses", label: "Courses" }
      ]}
    >
      {children}
    </RoleShell>
  );
}
