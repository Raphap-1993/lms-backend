import Link from "next/link";

import { Card } from "@/components/Card";
import { LoginForm } from "@/components/LoginForm";

export default function LoginPage({
  searchParams
}: {
  searchParams?: { next?: string };
}) {
  return (
    <Card>
      <div className="mb-6">
        <h1 className="text-2xl font-semibold text-ink-900">Welcome back</h1>
        <p className="mt-2 text-sm text-ink-500">Sign in to continue to your LMS dashboard.</p>
      </div>

      <LoginForm nextPath={searchParams?.next} />

      <p className="mt-5 text-sm text-ink-500">
        Forgot your password?{" "}
        <Link href="/forgot-password" className="font-medium text-ink-900 underline-offset-2 hover:underline">
          Reset it
        </Link>
      </p>
    </Card>
  );
}
