import Link from "next/link";

import { Card } from "@/components/Card";

export default function ForgotPasswordPage() {
  return (
    <Card>
      <h1 className="text-2xl font-semibold text-ink-900">Reset password</h1>
      <p className="mt-2 text-sm text-ink-500">
        Password reset is managed by the Aya support team. Contact an administrator to recover your account.
      </p>
      <Link
        href="/login"
        className="mt-5 inline-flex text-sm font-medium text-ink-900 underline-offset-2 hover:underline"
      >
        Back to login
      </Link>
    </Card>
  );
}
