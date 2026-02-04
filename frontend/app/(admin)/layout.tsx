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
          href: "/admin/sections",
          label: "Sections",
          description: "Module structure and ordering"
        },
        {
          href: "/admin/lessons",
          label: "Lessons",
          description: "Content payload and sequence"
        },
        {
          href: "/admin/quizzes",
          label: "Quizzes",
          description: "Assessment authoring and scoring"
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
        },
        {
          href: "/admin/sections",
          label: "Manage modules",
          description: "Organize section order by course"
        },
        {
          href: "/admin/lessons",
          label: "Review lessons",
          description: "Validate lesson payload quality"
        },
        {
          href: "/admin/quizzes",
          label: "Manage quizzes",
          description: "Review questions and passing score"
        }
      ]}
    >
      {children}
    </RoleShell>
  );
}
