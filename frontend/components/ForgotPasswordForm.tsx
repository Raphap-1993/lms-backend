"use client";

import Link from "next/link";
import { FormEvent, useState } from "react";

import { logTelemetry } from "@/lib/telemetry";

type PasswordResetRequestRead = {
  sent?: boolean;
  detail?: string;
};

export function ForgotPasswordForm() {
  const [email, setEmail] = useState("");
  const [isPending, setIsPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setIsPending(true);
    setError(null);

    try {
      const response = await fetch("/api/password-reset/request", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email })
      });

      const body = (await response.json()) as PasswordResetRequestRead;
      if (!response.ok) {
        logTelemetry("auth.password_reset.request.client_failure", { status: response.status });
        setError(body.detail ?? "Unable to request password reset.");
        return;
      }

      logTelemetry("auth.password_reset.request.client_success");
      setDone(true);
    } catch {
      logTelemetry("auth.password_reset.request.client_network_error");
      setError("Unable to request password reset right now.");
    } finally {
      setIsPending(false);
    }
  }

  if (done) {
    return (
      <div className="space-y-3">
        <p className="text-sm text-ink-700">
          If an account exists for <span className="font-semibold text-ink-900">{email.trim()}</span>, you will receive
          an email with a link to set a new password.
        </p>
        <Link
          href="/login"
          className="inline-flex items-center justify-center rounded-xl bg-aya-gradient px-4 py-2 text-sm font-semibold text-white shadow-float transition hover:brightness-105"
        >
          Back to login
        </Link>
      </div>
    );
  }

  return (
    <form className="space-y-4" onSubmit={handleSubmit}>
      <div className="space-y-1">
        <label htmlFor="email" className="text-sm font-medium text-ink-700">
          Email
        </label>
        <input
          id="email"
          name="email"
          type="email"
          value={email}
          onChange={(event) => setEmail(event.target.value)}
          required
          autoComplete="email"
          className="w-full rounded-xl border border-surface-200 bg-white px-3 py-2 text-sm text-ink-900 outline-none ring-0 placeholder:text-ink-500 transition focus:border-brand-500"
        />
      </div>

      {error && <p className="text-sm text-rose-700">{error}</p>}

      <button
        type="submit"
        disabled={isPending}
        className="inline-flex w-full items-center justify-center rounded-xl bg-aya-gradient px-4 py-2 text-sm font-semibold text-white shadow-float transition hover:brightness-105 disabled:cursor-not-allowed disabled:bg-surface-200 disabled:text-ink-500 disabled:shadow-none"
      >
        {isPending ? "Sending..." : "Send reset link"}
      </button>
    </form>
  );
}

