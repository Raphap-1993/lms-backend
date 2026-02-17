"use client";

import { FormEvent, useState } from "react";

import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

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
      <div className="rounded-xl border border-[#c7ddd2] bg-[#eef7f1] px-3 py-2">
        <p className="text-xs uppercase tracking-[0.12em] text-[#637a70]">Role</p>
        <p className="text-sm font-medium text-[#1b3f35]">{roleLabel}</p>
      </div>

      <div className="space-y-1">
        <Label htmlFor="profile-email" className="text-[#23473d]">
          Email
        </Label>
        <Input
          id="profile-email"
          type="email"
          value={email}
          onChange={(event) => setEmail(event.target.value)}
          className="border-[#c7ddd2] bg-white text-[#1b3f35]"
          required
        />
      </div>

      <div className="space-y-1">
        <Label htmlFor="profile-password" className="text-[#23473d]">
          New password
        </Label>
        <Input
          id="profile-password"
          type="password"
          value={password}
          onChange={(event) => setPassword(event.target.value)}
          className="border-[#c7ddd2] bg-white text-[#1b3f35]"
          placeholder="Leave blank to keep current password"
        />
      </div>

      {error && (
        <Alert variant="destructive">
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}
      {success && (
        <Alert variant="aya">
          <AlertDescription>{success}</AlertDescription>
        </Alert>
      )}

      <Button type="submit" disabled={isPending} variant="aya">
        {isPending ? "Saving..." : "Save profile"}
      </Button>
    </form>
  );
}
