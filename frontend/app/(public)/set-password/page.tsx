import Link from "next/link";

import { Card } from "@/components/Card";
import { SetPasswordForm } from "@/components/SetPasswordForm";

export default function SetPasswordPage({
  searchParams
}: {
  searchParams?: { token?: string };
}) {
  return (
    <Card>
      <div className="mb-6">
        <p className="text-xs uppercase tracking-[0.14em] text-ink-500">Aya Healing Retreats</p>
        <h1 className="mt-2 text-2xl font-semibold text-ink-900">Set your password</h1>
        <p className="mt-2 text-sm text-ink-500">Choose a new password to access your courses.</p>
      </div>

      <SetPasswordForm token={searchParams?.token ?? null} />

      <p className="mt-5 text-sm text-ink-500">
        Already have access?{" "}
        <Link href="/login" className="font-medium text-ink-900 underline-offset-2 hover:underline">
          Back to login
        </Link>
      </p>
    </Card>
  );
}

