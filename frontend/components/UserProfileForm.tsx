"use client";

import { FormEvent, useState } from "react";

type UserProfileFormProps = {
  initialEmail: string;
  roleLabel: string;
};

export function UserProfileForm({ initialEmail, roleLabel }: UserProfileFormProps) {
  const [email, setEmail] = useState(initialEmail);
  const [password, setPassword] = useState("");
  const [isPending, setIsPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setIsPending(true);
    setError(null);
    setSuccess(null);

    try {
      const response = await fetch("/api/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email,
          password
        })
      });

      const body = (await response.json()) as { detail?: string };
      if (!response.ok) {
        setError(body.detail ?? "Unable to update profile");
        return;
      }

      setPassword("");
      setSuccess("Profile updated successfully.");
    } catch {
      setError("Unable to update profile right now.");
    } finally {
      setIsPending(false);
    }
  }

  return (
    <form className="space-y-4" onSubmit={onSubmit}>
      <div className="rounded-xl border border-surface-200 bg-surface-50 px-3 py-2">
        <p className="text-xs uppercase tracking-[0.12em] text-ink-500">Role</p>
        <p className="text-sm font-medium text-ink-900">{roleLabel}</p>
      </div>

      <div className="space-y-1">
        <label htmlFor="profile-email" className="text-sm font-medium text-ink-700">
          Email
        </label>
        <input
          id="profile-email"
          type="email"
          value={email}
          onChange={(event) => setEmail(event.target.value)}
          className="w-full rounded-xl border border-surface-200 bg-white px-3 py-2 text-sm text-ink-900 outline-none"
          required
        />
      </div>

      <div className="space-y-1">
        <label htmlFor="profile-password" className="text-sm font-medium text-ink-700">
          New password
        </label>
        <input
          id="profile-password"
          type="password"
          value={password}
          onChange={(event) => setPassword(event.target.value)}
          className="w-full rounded-xl border border-surface-200 bg-white px-3 py-2 text-sm text-ink-900 outline-none"
          placeholder="Leave blank to keep current password"
        />
      </div>

      {error && <p className="text-sm text-rose-700">{error}</p>}
      {success && <p className="text-sm text-brand-700">{success}</p>}

      <button
        type="submit"
        disabled={isPending}
        className="inline-flex items-center rounded-xl bg-aya-gradient px-4 py-2 text-sm font-semibold text-white shadow-float disabled:cursor-not-allowed disabled:bg-surface-200 disabled:text-ink-500 disabled:shadow-none"
      >
        {isPending ? "Saving..." : "Save profile"}
      </button>
    </form>
  );
}
