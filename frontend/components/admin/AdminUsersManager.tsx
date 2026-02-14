"use client";

import { FormEvent, useState } from "react";

import {
  AdminActionIconButton,
  AdminCrudHeaderCard,
  AdminCrudListTopBar,
  AdminCrudMeta,
  AdminCrudPager,
  AdminDeleteConfirmPanel,
  AdminRowsPerPage,
  IconChevron,
  IconPencil,
  IconTrash
} from "@/components/admin/AdminCrudLayout";
import { buildUserRowSubtitle } from "@/lib/admin-display";
import { AUTH_ROLES } from "@/lib/auth";
import type {
  InternalAdminUserCreateRequest,
  InternalAdminUserRead,
  InternalAdminUserUpdateRequest,
  InternalAdminUsersRead
} from "@/lib/types";

const ROLE_OPTIONS: InternalAdminUserRead["role"][] = [
  AUTH_ROLES.STUDENT,
  AUTH_ROLES.INSTRUCTOR,
  AUTH_ROLES.ADMIN
];

const PAGE_SIZE_OPTIONS = [10, 20, 50] as const;

type AdminUsersManagerProps = {
  initialData: InternalAdminUsersRead;
};

type CreateFormState = InternalAdminUserCreateRequest;

function generateTemporaryPassword(): string {
  try {
    const bytes = new Uint8Array(32);
    crypto.getRandomValues(bytes);
    return Array.from(bytes)
      .map((value) => value.toString(16).padStart(2, "0"))
      .join("");
  } catch {
    return `${Date.now()}-${Math.random().toString(16).slice(2)}-${Math.random().toString(16).slice(2)}`;
  }
}

export function AdminUsersManager({ initialData }: AdminUsersManagerProps) {
  const [users, setUsers] = useState(initialData.users);
  const [page, setPage] = useState(initialData.page);
  const [pageSize, setPageSize] = useState(initialData.page_size);
  const [totalItems, setTotalItems] = useState(initialData.total_items);
  const [totalPages, setTotalPages] = useState(initialData.total_pages);
  const [appliedQuery, setAppliedQuery] = useState(initialData.query ?? "");
  const [queryInput, setQueryInput] = useState(initialData.query ?? "");

  const [isListPending, setIsListPending] = useState(false);
  const [listError, setListError] = useState<string | null>(null);
  const [listSuccess, setListSuccess] = useState<string | null>(null);

  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [createState, setCreateState] = useState<CreateFormState>({
    email: "",
    password: "",
    role: AUTH_ROLES.STUDENT,
    is_active: true
  });
  const [createPending, setCreatePending] = useState(false);
  const [createError, setCreateError] = useState<string | null>(null);
  const [createSuccess, setCreateSuccess] = useState<string | null>(null);

  async function loadUsers(options?: {
    page?: number;
    pageSize?: number;
    query?: string | null;
  }) {
    const targetPage = options?.page ?? page;
    const targetPageSize = options?.pageSize ?? pageSize;
    const targetQuery = options?.query ?? appliedQuery;

    setIsListPending(true);
    setListError(null);

    try {
      const response = await fetch(buildUsersUrl(targetPage, targetPageSize, targetQuery), {
        method: "GET"
      });
      const body = (await response.json()) as InternalAdminUsersRead & { detail?: string };
      if (!response.ok) {
        setListError(body.detail ?? "Unable to load users.");
        return;
      }

      setUsers(body.users);
      setPage(body.page);
      setPageSize(body.page_size);
      setTotalItems(body.total_items);
      setTotalPages(body.total_pages);
      setAppliedQuery(body.query ?? "");
      setQueryInput(body.query ?? "");
    } catch {
      setListError("Unable to load users right now.");
    } finally {
      setIsListPending(false);
    }
  }

  async function handleCreateUser(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setCreatePending(true);
    setCreateError(null);
    setCreateSuccess(null);
    setListSuccess(null);

    try {
      const payload: CreateFormState = {
        ...createState,
        password: generateTemporaryPassword()
      };

      const response = await fetch("/api/admin/users", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload)
      });

      const body = (await response.json()) as InternalAdminUserRead & { detail?: string };
      if (!response.ok) {
        setCreateError(body.detail ?? "Unable to create user.");
        return;
      }

      setCreateSuccess("User created. Access email will be sent automatically.");
      setCreateState({
        email: "",
        password: "",
        role: AUTH_ROLES.STUDENT,
        is_active: true
      });
      setIsCreateOpen(false);

      await loadUsers({
        page: appliedQuery ? page : 1,
        pageSize,
        query: appliedQuery || null
      });
    } catch {
      setCreateError("Unable to create user right now.");
    } finally {
      setCreatePending(false);
    }
  }

  function handleUserUpdated(updatedUser: InternalAdminUserRead) {
    setUsers((prev) => prev.map((user) => (user.id === updatedUser.id ? updatedUser : user)));
  }

  async function handleUserDeleted(deletedUser: { id: string; email: string }) {
    const shouldGoPreviousPage = users.length === 1 && page > 1;
    await loadUsers({
      page: shouldGoPreviousPage ? page - 1 : page,
      pageSize,
      query: appliedQuery || null
    });
    setListSuccess(`User "${deletedUser.email}" deleted.`);
  }

  async function handleSearchSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setListSuccess(null);
    await loadUsers({
      page: 1,
      pageSize,
      query: queryInput.trim() || null
    });
  }

  async function handleClearSearch() {
    if (!appliedQuery && !queryInput) {
      return;
    }

    setListSuccess(null);
    await loadUsers({
      page: 1,
      pageSize,
      query: null
    });
  }

  async function handlePageSizeChange(value: number) {
    setListSuccess(null);
    await loadUsers({
      page: 1,
      pageSize: value,
      query: appliedQuery || null
    });
  }

  async function goToPage(targetPage: number) {
    setListSuccess(null);
    await loadUsers({
      page: targetPage,
      pageSize,
      query: appliedQuery || null
    });
  }

  return (
    <div className="space-y-4">
      <AdminCrudHeaderCard
        title="Users inbox"
        description="Paginated directory with edit controls and role governance."
        isCreateOpen={isCreateOpen}
        createLabel="Create new user"
        onToggleCreate={() => {
          setIsCreateOpen((prev) => !prev);
          setCreateError(null);
          setCreateSuccess(null);
        }}
      />

      {isCreateOpen && (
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

            <div className="md:col-span-2 rounded-xl border border-surface-200 bg-surface-50 px-3 py-2 text-sm text-ink-600">
              A secure one-time access link will be emailed so the user can set their password.
            </div>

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
      )}

      <section className="rounded-2xl border border-white/70 bg-white/85 p-4 shadow-soft backdrop-blur">
        <AdminCrudListTopBar
          filters={
            <form className="flex w-full flex-col gap-2 sm:flex-row sm:items-center lg:max-w-xl" onSubmit={handleSearchSubmit}>
              <input
                type="search"
                value={queryInput}
                onChange={(event) => setQueryInput(event.target.value)}
                placeholder="Search by email or role"
                className="w-full rounded-xl border border-surface-200 bg-white px-3 py-2 text-sm text-ink-900 outline-none"
              />
              <div className="flex items-center gap-2">
                <button
                  type="submit"
                  disabled={isListPending}
                  className="inline-flex items-center rounded-xl border border-surface-200 bg-white px-3 py-2 text-sm font-medium text-ink-700 transition hover:bg-surface-100 disabled:cursor-not-allowed disabled:opacity-70"
                >
                  Search
                </button>
                <button
                  type="button"
                  onClick={handleClearSearch}
                  disabled={isListPending}
                  className="inline-flex items-center rounded-xl border border-surface-200 bg-white px-3 py-2 text-sm font-medium text-ink-700 transition hover:bg-surface-100 disabled:cursor-not-allowed disabled:opacity-70"
                >
                  Clear
                </button>
              </div>
            </form>
          }
          rowsPerPage={<AdminRowsPerPage value={pageSize} options={PAGE_SIZE_OPTIONS} onChange={(value) => void handlePageSizeChange(value)} />}
        />

        <AdminCrudMeta
          summary={`${totalItems} users total${appliedQuery ? ` - filtered by "${appliedQuery}"` : ""}`}
          page={page}
          totalPages={totalPages}
        />

        {listSuccess && <p className="mt-2 text-sm text-brand-700">{listSuccess}</p>}
        {listError && <p className="mt-2 text-sm text-rose-700">{listError}</p>}

        <div className="mt-3 space-y-3">
          {users.length === 0 && !isListPending && (
            <p className="rounded-xl border border-surface-200 bg-surface-50 px-3 py-2 text-sm text-ink-500">
              No users found for the current criteria.
            </p>
          )}

          {users.map((user) => (
            <AdminUserRow
              key={user.id}
              user={user}
              onUserUpdated={handleUserUpdated}
              onUserDeleted={(deletedUser) => void handleUserDeleted(deletedUser)}
            />
          ))}
        </div>

        <AdminCrudPager
          page={page}
          totalPages={totalPages}
          isPending={isListPending}
          onPrevious={() => void goToPage(page - 1)}
          onNext={() => void goToPage(page + 1)}
        />
      </section>
    </div>
  );
}

type AdminUserRowProps = {
  user: InternalAdminUserRead;
  onUserUpdated: (user: InternalAdminUserRead) => void;
  onUserDeleted: (deletedUser: { id: string; email: string }) => Promise<void> | void;
};

function AdminUserRow({ user, onUserUpdated, onUserDeleted }: AdminUserRowProps) {
  const [email, setEmail] = useState(user.email);
  const [role, setRole] = useState<InternalAdminUserRead["role"]>(user.role);
  const [isActive, setIsActive] = useState(user.is_active);
  const [password, setPassword] = useState("");
  const [isExpanded, setIsExpanded] = useState(false);
  const [isDeleteConfirmOpen, setIsDeleteConfirmOpen] = useState(false);
  const [isPending, setIsPending] = useState(false);
  const [isDeactivatePending, setIsDeactivatePending] = useState(false);
  const [isDeletePending, setIsDeletePending] = useState(false);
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

  async function handleDeactivate() {
    if (!isActive) {
      setSuccess("User is already inactive.");
      return;
    }

    setIsDeactivatePending(true);
    setError(null);
    setSuccess(null);

    try {
      const response = await fetch(`/api/admin/users/${user.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ is_active: false })
      });
      const body = (await response.json()) as InternalAdminUserRead & { detail?: string };
      if (!response.ok) {
        setError(body.detail ?? "Unable to deactivate user.");
        return;
      }

      onUserUpdated(body);
      setEmail(body.email);
      setRole(body.role);
      setIsActive(body.is_active);
      setIsDeleteConfirmOpen(false);
      setSuccess("Account deactivated. You can still restore it later.");
    } catch {
      setError("Unable to deactivate user right now.");
    } finally {
      setIsDeactivatePending(false);
    }
  }

  async function handleDeletePermanently() {
    setIsDeletePending(true);
    setError(null);
    setSuccess(null);

    try {
      const response = await fetch(`/api/admin/users/${user.id}`, {
        method: "DELETE"
      });
      if (!response.ok) {
        const body = (await response.json().catch(() => null)) as { detail?: string } | null;
        setError(body?.detail ?? "Unable to delete user.");
        return;
      }

      setIsDeleteConfirmOpen(false);
      await onUserDeleted({ id: user.id, email: user.email });
    } catch {
      setError("Unable to delete user right now.");
    } finally {
      setIsDeletePending(false);
    }
  }

  return (
    <form className="rounded-xl border border-surface-200 bg-surface-50 p-3" onSubmit={handleSave}>
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="truncate text-sm font-semibold text-ink-900">{email}</p>
          <p className="mt-0.5 text-xs text-ink-500">
            {buildUserRowSubtitle(role, isActive, user.created_at)}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <AdminActionIconButton
            title={isExpanded ? "Hide edit" : "Edit user"}
            onClick={() => setIsExpanded((prev) => !prev)}
            disabled={isPending || isDeletePending || isDeactivatePending}
          >
            {isExpanded ? <IconChevron expanded /> : <IconPencil />}
          </AdminActionIconButton>
          <AdminActionIconButton
            title="Delete user"
            tone="danger"
            onClick={() => {
              setIsDeleteConfirmOpen((prev) => !prev);
              setError(null);
              setSuccess(null);
            }}
            disabled={isPending || isDeletePending || isDeactivatePending}
          >
            <IconTrash />
          </AdminActionIconButton>
        </div>
      </div>

      <AdminDeleteConfirmPanel
        isOpen={isDeleteConfirmOpen}
        title="Choose delete strategy"
        description={`For business continuity, deactivate "${user.email}" first. Permanent delete removes access and audit linkage.`}
        confirmLabel="Delete permanently"
        onCancel={() => setIsDeleteConfirmOpen(false)}
        onConfirm={() => void handleDeletePermanently()}
        isPending={isDeletePending}
        disabled={isPending || isDeactivatePending}
        extraActions={
          <button
            type="button"
            onClick={() => void handleDeactivate()}
            disabled={isPending || isDeletePending || isDeactivatePending}
            className="inline-flex items-center rounded-lg border border-brand-300 bg-brand-100 px-2.5 py-1.5 text-xs font-semibold text-brand-700 transition hover:bg-brand-50 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {isDeactivatePending ? "Deactivating..." : "Deactivate first"}
          </button>
        }
      />

      {isExpanded && (
        <div className="mt-3 grid gap-3 rounded-xl border border-surface-200 bg-white/80 p-3 md:grid-cols-2 xl:grid-cols-[minmax(0,1.4fr)_160px_150px_minmax(0,1fr)_120px]">
          <div className="space-y-1 md:col-span-2 xl:col-span-1">
            <p className="text-xs uppercase tracking-[0.1em] text-ink-500">Email</p>
            <input
              type="email"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              className="w-full rounded-lg border border-surface-200 bg-white px-2.5 py-2 text-sm text-ink-900 outline-none"
              required
            />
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

          <div className="space-y-1 md:col-span-2 xl:col-span-1">
            <span className="text-xs uppercase tracking-[0.1em] text-ink-500">Actions</span>
            <button
              type="submit"
              disabled={isPending || isDeletePending || isDeactivatePending}
              className="w-full rounded-lg border border-brand-300 bg-brand-100 px-3 py-2 text-sm font-medium text-brand-700 transition hover:bg-brand-50 disabled:cursor-not-allowed disabled:opacity-70"
            >
              {isPending ? "Saving..." : "Save"}
            </button>
          </div>
        </div>
      )}

      {(error || success) && (
        <div className="mt-2">
          {error && <p className="text-xs text-rose-700">{error}</p>}
          {success && <p className="text-xs text-brand-700">{success}</p>}
        </div>
      )}
    </form>
  );
}

function buildUsersUrl(page: number, pageSize: number, query: string | null): string {
  const searchParams = new URLSearchParams();
  searchParams.set("page", String(page));
  searchParams.set("page_size", String(pageSize));
  if (query && query.trim()) {
    searchParams.set("q", query.trim());
  }

  return `/api/admin/users?${searchParams.toString()}`;
}
