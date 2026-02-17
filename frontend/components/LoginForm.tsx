"use client";

import Link from "next/link";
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
    <form className="space-y-5" onSubmit={handleSubmit}>
      <div className="space-y-1.5">
        <label htmlFor="email" className="text-sm font-medium text-[#264226]">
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
          placeholder="you@example.com"
          className="h-12 w-full rounded-[12px] border border-[#d4d8ca] bg-white px-4 text-base text-[#143538] outline-none ring-0 transition placeholder:text-[#95a199] focus:border-[#1f5c0c] focus:shadow-[0_0_0_3px_rgba(31,92,12,0.14)]"
        />
      </div>

      <div className="space-y-1.5">
        <label htmlFor="password" className="text-sm font-medium text-[#264226]">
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
          placeholder="Enter your password"
          className="h-12 w-full rounded-[12px] border border-[#d4d8ca] bg-white px-4 text-base text-[#143538] outline-none ring-0 transition placeholder:text-[#95a199] focus:border-[#1f5c0c] focus:shadow-[0_0_0_3px_rgba(31,92,12,0.14)]"
        />
      </div>

      <div className="flex items-center justify-between gap-3 pt-1 text-sm">
        <label className="inline-flex items-center gap-2 text-[#547054]">
          <input
            type="checkbox"
            className="h-4 w-4 rounded border border-[#98a996] text-[#1f5c0c] accent-[#1f5c0c] focus:ring-0"
          />
          Remember me
        </label>
        <Link href="/forgot-password" className="font-medium text-[#ea5013] underline-offset-2 hover:underline">
          Forgot?
        </Link>
      </div>

      {error && <p className="text-sm font-medium text-[#c53b18]">{error}</p>}

      <button
        type="submit"
        disabled={isPending}
        className="inline-flex h-12 w-full items-center justify-center rounded-[12px] bg-[#1f5c0c] px-4 text-lg font-semibold text-white shadow-[0_14px_28px_rgba(31,92,12,0.26)] transition hover:bg-[#174308] hover:shadow-[0_16px_30px_rgba(31,92,12,0.34)] disabled:cursor-not-allowed disabled:bg-[#d6d9ce] disabled:text-[#73806f] disabled:shadow-none"
      >
        {isPending ? "Signing in..." : "Sign in"}
      </button>
    </form>
  );
}
