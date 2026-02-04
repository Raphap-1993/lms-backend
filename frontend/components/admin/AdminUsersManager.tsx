"use client";

import { FormEvent, useMemo, useState } from "react";

import { AUTH_ROLES } from "@/lib/auth";
import type {
  InternalAdminUserCreateRequest,
  InternalAdminUserRead,
  InternalAdminUserUpdateRequest
} from "@/lib/types";

const ROLE_OPTIONS: InternalAdminUserRead["role"][] = [
  AUTH_ROLES.STUDENT,
  AUTH_ROLES.INSTRUCTOR,
  AUTH_ROLES.ADMIN
];

type AdminUsersManagerProps = {
  initialUsers: InternalAdminUserRead[];
};

type CreateFormState = InternalAdminUserCreateRequest;

export function AdminUsersManager({ initialUsers }: AdminUsersManagerProps) {
  const [users, setUsers] = useState(initialUsers);
  const [query, setQuery] = useState("");
  const [createState, setCreateState] = useState<CreateFormState>({
    email: "",
    password: "",
    role: "student",
    is_active: true
  });
  const [createPending, setCreatePending] = useState(false);
  const [createError, setCreateError] = useState<string | null>(null);
  const [createSuccess, setCreateSuccess] = useState<string | null>(null);

  const filteredUsers = useMemo(() => {
    const normalizedQuery = query.trim().toLowerCase();
    if (!normalizedQuery) {
      return users;
    }

    return users.filter((user) => {
      return (
        user.email.toLowerCase().includes(normalizedQuery) ||
        user.role.toLowerCase().includes(normalizedQuery)
      );
    });
  }, [query, users]);

  async function handleCreateUser(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setCreatePending(true);
    setCreateError(null);
    setCreateSuccess(null);

    try {
      const response = await fetch("/api/admin/users", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(createState)
      });

      const body = (await response.json()) as InternalAdminUserRead & { detail?: string };
      if (!response.ok) {
        setCreateError(body.detail ?? "Unable to create user.");
        return;
      }

      setUsers((prev) => [body, ...prev]);
      setCreateState({
        email: "",
        password: "",
        role: "student",
        is_active: true
      });
      setCreateSuccess("User created.");
    } catch {
      setCreateError("Unable to create user right now.");
    } finally {
      setCreatePending(false);
    }
  }

  function handleUserUpdated(updatedUser: InternalAdminUserRead) {
    setUsers((prev) => prev.map((user) => (user.id === updatedUser.id ? updatedUser : user)));
  }

  return (
    <div className="space-y-4">
      <section className="rounded-2xl border border-white/70 bg-white/85 p-4 shadow-soft backdrop-blur">
        <h3 className="text-lg font-semibold text-ink-900">Create user</h3>
        <form className="mt-3 grid gap-3 md:grid-cols-2" onSubmit={handleCreateUser}>
          <label className="space-y-1">
            <span className="text-xs uppercase tracking-[0.12em] text-ink-500">Email</span>
            <input
              type="email"
              value={createState.email}
              onChange={(event) => setCreateState((prev) => ({ ...prev, email: event.target.value }))}
              className="w-full rounded-xl border border-surface-200 bg-white px-3 py-2 text-sm text-ink-900 outline-none"
              required
            />
          </label>

          <label className="space-y-1">
            <span className="text-xs uppercase tracking-[0.12em] text-ink-500">Temporary password</span>
            <input
              type="password"
              value={createState.password}
              onChange={(event) => setCreateState((prev) => ({ ...prev, password: event.target.value }))}
              className="w-full rounded-xl border border-surface-200 bg-white px-3 py-2 text-sm text-ink-900 outline-none"
              required
            />
          </label>

          <label className="space-y-1">
            <span className="text-xs uppercase tracking-[0.12em] text-ink-500">Role</span>
            <select
              value={createState.role}
              onChange={(event) =>
                setCreateState((prev) => ({ ...prev, role: event.target.value as CreateFormState["role"] }))
              }
              className="w-full rounded-xl border border-surface-200 bg-white px-3 py-2 text-sm text-ink-900 outline-none"
            >
              {ROLE_OPTIONS.map((role) => (
                <option key={role} value={role}>
                  {role}
                </option>
              ))}
            </select>
          </label>

          <label className="flex items-center gap-2 rounded-xl border border-surface-200 bg-surface-50 px-3 py-2 text-sm text-ink-700">
            <input
              type="checkbox"
              checked={createState.is_active}
              onChange={(event) => setCreateState((prev) => ({ ...prev, is_active: event.target.checked }))}
              className="h-4 w-4 rounded border-surface-300"
            />
            Active account
          </label>

          <div className="md:col-span-2 flex items-center gap-3">
            <button
              type="submit"
              disabled={createPending}
              className="inline-flex items-center rounded-xl bg-aya-gradient px-4 py-2 text-sm font-semibold text-white shadow-float disabled:cursor-not-allowed disabled:opacity-70"
            >
              {createPending ? "Creating..." : "Create user"}
            </button>
            {createError && <p className="text-sm text-rose-700">{createError}</p>}
            {createSuccess && <p className="text-sm text-brand-700">{createSuccess}</p>}
          </div>
        </form>
      </section>

      <section className="rounded-2xl border border-white/70 bg-white/85 p-4 shadow-soft backdrop-blur">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <h3 className="text-lg font-semibold text-ink-900">Manage users</h3>
          <input
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Filter by email or role"
            className="w-full rounded-xl border border-surface-200 bg-white px-3 py-2 text-sm text-ink-900 outline-none sm:max-w-xs"
          />
        </div>

        <div className="mt-3 space-y-3">
          {filteredUsers.length === 0 && (
            <p className="rounded-xl border border-surface-200 bg-surface-50 px-3 py-2 text-sm text-ink-500">
              No users match the current filter.
            </p>
          )}

          {filteredUsers.map((user) => (
            <AdminUserRow key={user.id} user={user} onUserUpdated={handleUserUpdated} />
          ))}
        </div>
      </section>
    </div>
  );
}

type AdminUserRowProps = {
  user: InternalAdminUserRead;
  onUserUpdated: (user: InternalAdminUserRead) => void;
};

function AdminUserRow({ user, onUserUpdated }: AdminUserRowProps) {
  const [email, setEmail] = useState(user.email);
  const [role, setRole] = useState<InternalAdminUserRead["role"]>(user.role);
  const [isActive, setIsActive] = useState(user.is_active);
  const [password, setPassword] = useState("");
  const [isPending, setIsPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  async function handleSave(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setIsPending(true);
    setError(null);
    setSuccess(null);

    const payload: InternalAdminUserUpdateRequest = {};
    const cleanEmail = email.trim();
    const cleanPassword = password.trim();

    if (cleanEmail && cleanEmail !== user.email) {
      payload.email = cleanEmail;
    }
    if (cleanPassword) {
      payload.password = cleanPassword;
    }
    if (role !== user.role) {
      payload.role = role;
    }
    if (isActive !== user.is_active) {
      payload.is_active = isActive;
    }

    if (Object.keys(payload).length === 0) {
      setSuccess("No changes to save.");
      setIsPending(false);
      return;
    }

    try {
      const response = await fetch(`/api/admin/users/${user.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload)
      });

      const body = (await response.json()) as InternalAdminUserRead & { detail?: string };
      if (!response.ok) {
        setError(body.detail ?? "Unable to update user.");
        return;
      }

      onUserUpdated(body);
      setEmail(body.email);
      setRole(body.role);
      setIsActive(body.is_active);
      setPassword("");
      setSuccess("Saved.");
    } catch {
      setError("Unable to update user right now.");
    } finally {
      setIsPending(false);
    }
  }

  return (
    <form
      className="grid gap-3 rounded-xl border border-surface-200 bg-surface-50 p-3 lg:grid-cols-[minmax(0,1.5fr)_160px_150px_minmax(0,1fr)_120px]"
      onSubmit={handleSave}
    >
      <div className="space-y-1">
        <p className="text-xs uppercase tracking-[0.1em] text-ink-500">Email</p>
        <input
          type="email"
          value={email}
          onChange={(event) => setEmail(event.target.value)}
          className="w-full rounded-lg border border-surface-200 bg-white px-2.5 py-2 text-sm text-ink-900 outline-none"
          required
        />
        <p className="truncate text-xs text-ink-500">ID: {user.id}</p>
      </div>

      <label className="space-y-1">
        <span className="text-xs uppercase tracking-[0.1em] text-ink-500">Role</span>
        <select
          value={role}
          onChange={(event) => setRole(event.target.value as InternalAdminUserRead["role"])}
          className="w-full rounded-lg border border-surface-200 bg-white px-2.5 py-2 text-sm text-ink-900 outline-none"
        >
          {ROLE_OPTIONS.map((roleValue) => (
            <option key={roleValue} value={roleValue}>
              {roleValue}
            </option>
          ))}
        </select>
      </label>

      <label className="space-y-1">
        <span className="text-xs uppercase tracking-[0.1em] text-ink-500">Status</span>
        <span className="flex items-center gap-2 rounded-lg border border-surface-200 bg-white px-2.5 py-2 text-sm text-ink-700">
          <input
            type="checkbox"
            checked={isActive}
            onChange={(event) => setIsActive(event.target.checked)}
            className="h-4 w-4 rounded border-surface-300"
          />
          Active
        </span>
      </label>

      <label className="space-y-1">
        <span className="text-xs uppercase tracking-[0.1em] text-ink-500">Reset password</span>
        <input
          type="password"
          value={password}
          onChange={(event) => setPassword(event.target.value)}
          placeholder="Optional"
          className="w-full rounded-lg border border-surface-200 bg-white px-2.5 py-2 text-sm text-ink-900 outline-none"
        />
      </label>

      <div className="space-y-1">
        <span className="text-xs uppercase tracking-[0.1em] text-ink-500">Actions</span>
        <button
          type="submit"
          disabled={isPending}
          className="w-full rounded-lg border border-brand-300 bg-brand-100 px-3 py-2 text-sm font-medium text-brand-700 transition hover:bg-brand-50 disabled:cursor-not-allowed disabled:opacity-70"
        >
          {isPending ? "Saving..." : "Save"}
        </button>
        {error && <p className="text-xs text-rose-700">{error}</p>}
        {success && <p className="text-xs text-brand-700">{success}</p>}
      </div>
    </form>
  );
}
