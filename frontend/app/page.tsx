import { redirect } from "next/navigation";

import { getRoleDashboardPath } from "@/lib/auth";
import { getServerSession } from "@/lib/auth-server";

export default function HomePage() {
  const session = getServerSession();

  if (!session) {
    redirect("/login");
  }

  redirect(getRoleDashboardPath(session.role));
}
