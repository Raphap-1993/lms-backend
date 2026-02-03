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
        <p className="text-xs uppercase tracking-[0.14em] text-ink-500">Aya Healing Retreats</p>
        <h1 className="mt-2 text-2xl font-semibold text-ink-900">Welcome back</h1>
        <p className="mt-2 text-sm text-ink-500">Sign in to continue your Icaros learning journey.</p>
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
