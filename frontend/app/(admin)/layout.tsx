import { RoleShell } from "@/components/RoleShell";
import { AUTH_ROLES } from "@/lib/auth";
import { requireServerSession } from "@/lib/auth-server";

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  const session = requireServerSession({ allowedRoles: [AUTH_ROLES.ADMIN] });

  return (
    <RoleShell
      title="Admin command"
      subtitle="Admin"
      currentUserId={session.userId}
      currentRole={session.role}
      profileHref="/admin/profile"
      roleDescription="Operate users and course catalog with clear governance controls."
      links={[
        {
          href: "/admin/dashboard",
          label: "Overview",
          description: "Platform health and totals"
        },
        {
          href: "/admin/users",
          label: "Users",
          description: "Directory and account status"
        },
        {
          href: "/admin/courses",
          label: "Courses",
          description: "Catalog visibility and updates"
        },
        {
          href: "/admin/profile",
          label: "My profile",
          description: "Email and password settings"
        }
      ]}
      quickLinks={[
        {
          href: "/admin/users",
          label: "Manage users",
          description: "Review account access quickly"
        },
        {
          href: "/admin/courses",
          label: "Audit catalog",
          description: "Check publish/draft balance"
        }
      ]}
    >
      {children}
    </RoleShell>
  );
}
