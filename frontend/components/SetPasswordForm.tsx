"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { FormEvent, useMemo, useState } from "react";

import { logTelemetry } from "@/lib/telemetry";

type SetPasswordFormProps = {
  token?: string | null;
};

type PasswordResetConfirmRead = {
  updated?: boolean;
  detail?: string;
};

function matchesPasswordPolicy(password: string): boolean {
  if (password.length < 10) {
    return false;
  }
  if (!/[a-z]/.test(password)) {
    return false;
  }
  if (!/[A-Z]/.test(password)) {
    return false;
  }
  if (!/\d/.test(password)) {
    return false;
  }
  return true;
}

export function SetPasswordForm({ token }: SetPasswordFormProps) {
  const router = useRouter();

  const cleanToken = useMemo(() => (token ?? "").trim(), [token]);

  const [password, setPassword] = useState("");
  const [passwordConfirm, setPasswordConfirm] = useState("");
  const [isPending, setIsPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);

    const cleanPassword = password.trim();
    const cleanConfirm = passwordConfirm.trim();

    if (!cleanToken) {
      setError("This link is missing a token.");
      return;
    }
    if (!matchesPasswordPolicy(cleanPassword)) {
      setError("Use at least 10 characters with uppercase, lowercase, and a number.");
      return;
    }
    if (cleanPassword !== cleanConfirm) {
      setError("Passwords do not match.");
      return;
    }

    setIsPending(true);
    try {
      const response = await fetch("/api/password-reset/confirm", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token: cleanToken, password: cleanPassword })
      });

      const body = (await response.json()) as PasswordResetConfirmRead;
      if (!response.ok) {
        logTelemetry("auth.password_reset.confirm.client_failure", { status: response.status });
        setError(body.detail ?? "Unable to update password.");
        return;
      }

      setDone(true);
      logTelemetry("auth.password_reset.confirm.client_success");
      router.refresh();
    } catch {
      logTelemetry("auth.password_reset.confirm.client_network_error");
      setError("Unable to update password right now.");
    } finally {
      setIsPending(false);
    }
  }

  if (!cleanToken) {
    return (
      <div className="space-y-3">
        <p className="text-sm text-rose-700">Invalid or missing reset token.</p>
        <Link href="/login" className="text-sm font-medium text-ink-900 underline-offset-2 hover:underline">
          Back to login
        </Link>
      </div>
    );
  }

  if (done) {
    return (
      <div className="space-y-3">
        <p className="text-sm text-brand-700">Password updated. You can sign in now.</p>
        <Link
          href="/login"
          className="inline-flex items-center justify-center rounded-xl bg-aya-gradient px-4 py-2 text-sm font-semibold text-white shadow-float transition hover:brightness-105"
        >
          Go to login
        </Link>
      </div>
    );
  }

  return (
    <form className="space-y-4" onSubmit={handleSubmit}>
      <div className="space-y-1">
        <label htmlFor="password" className="text-sm font-medium text-ink-700">
          New password
        </label>
        <input
          id="password"
          name="password"
          type="password"
          value={password}
          onChange={(event) => setPassword(event.target.value)}
          required
          autoComplete="new-password"
          className="w-full rounded-xl border border-surface-200 bg-white px-3 py-2 text-sm text-ink-900 outline-none ring-0 placeholder:text-ink-500 transition focus:border-brand-500"
        />
        <p className="text-xs text-ink-500">Use 10+ characters with uppercase, lowercase, and a number.</p>
      </div>

      <div className="space-y-1">
        <label htmlFor="passwordConfirm" className="text-sm font-medium text-ink-700">
          Confirm password
        </label>
        <input
          id="passwordConfirm"
          name="passwordConfirm"
          type="password"
          value={passwordConfirm}
          onChange={(event) => setPasswordConfirm(event.target.value)}
          required
          autoComplete="new-password"
          className="w-full rounded-xl border border-surface-200 bg-white px-3 py-2 text-sm text-ink-900 outline-none ring-0 placeholder:text-ink-500 transition focus:border-brand-500"
        />
      </div>

      {error && <p className="text-sm text-rose-700">{error}</p>}

      <button
        type="submit"
        disabled={isPending}
        className="inline-flex w-full items-center justify-center rounded-xl bg-aya-gradient px-4 py-2 text-sm font-semibold text-white shadow-float transition hover:brightness-105 disabled:cursor-not-allowed disabled:bg-surface-200 disabled:text-ink-500 disabled:shadow-none"
      >
        {isPending ? "Updating..." : "Set password"}
      </button>
    </form>
  );
}
