import { RoleShell } from "@/components/RoleShell";
import { AUTH_ROLES } from "@/lib/auth";
import { requireServerSession } from "@/lib/auth-server";

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  requireServerSession({ allowedRoles: [AUTH_ROLES.ADMIN] });

  return (
    <RoleShell
      title="Admin workspace"
      subtitle="Admin"
      links={[
        { href: "/admin/dashboard", label: "Dashboard" },
        { href: "/admin/users", label: "Users" },
        { href: "/admin/courses", label: "Courses" }
      ]}
    >
      {children}
    </RoleShell>
  );
}
