"use client";

import { useRouter } from "next/navigation";
import { FormEvent, useState } from "react";

import { logTelemetry } from "@/lib/telemetry";

type LoginFormProps = {
  nextPath?: string | null;
};

type LoginResponse = {
  redirectTo?: string;
};

export function LoginForm({ nextPath }: LoginFormProps) {
  const router = useRouter();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [isPending, setIsPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setIsPending(true);
    setError(null);

    try {
      const response = await fetch("/api/auth", {
        method: "POST",
        headers: {
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          email,
          password,
          next: nextPath
        })
      });

      const body = (await response.json()) as { detail?: string } & LoginResponse;

      if (!response.ok) {
        logTelemetry("auth.login.client_failure", { status: response.status });
        setError(body.detail ?? "Invalid credentials");
        return;
      }

      logTelemetry("auth.login.client_success", { redirectTo: body.redirectTo ?? "/" });
      router.replace(body.redirectTo ?? "/");
      router.refresh();
    } catch {
      logTelemetry("auth.login.client_network_error");
      setError("Unable to sign in right now.");
    } finally {
      setIsPending(false);
    }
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

      <div className="space-y-1">
        <label htmlFor="password" className="text-sm font-medium text-ink-700">
          Password
        </label>
        <input
          id="password"
          name="password"
          type="password"
          value={password}
          onChange={(event) => setPassword(event.target.value)}
          required
          autoComplete="current-password"
          className="w-full rounded-xl border border-surface-200 bg-white px-3 py-2 text-sm text-ink-900 outline-none ring-0 placeholder:text-ink-500 transition focus:border-brand-500"
        />
      </div>

      {error && <p className="text-sm text-rose-700">{error}</p>}

      <button
        type="submit"
        disabled={isPending}
        className="inline-flex w-full items-center justify-center rounded-xl bg-aya-gradient px-4 py-2 text-sm font-semibold text-white shadow-float transition hover:brightness-105 disabled:cursor-not-allowed disabled:bg-surface-200 disabled:text-ink-500 disabled:shadow-none"
      >
        {isPending ? "Signing in..." : "Sign in"}
      </button>
    </form>
  );
}
