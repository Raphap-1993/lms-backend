import { StudentShell } from "@/components/student/StudentShell";
import { AUTH_ROLES } from "@/lib/auth";
import { requireServerSession } from "@/lib/auth-server";

export default function StudentLayout({ children }: { children: React.ReactNode }) {
  const session = requireServerSession({ allowedRoles: [AUTH_ROLES.STUDENT] });

  return (
    <div className="aya-grid-bg min-h-screen">
      <StudentShell currentUserId={session.userId}>{children}</StudentShell>
    </div>
  );
}
