import type { ReactNode } from "react";

type AdminCrudHeaderCardProps = {
  title: string;
  description: string;
  isCreateOpen: boolean;
  onToggleCreate: () => void;
  createLabel: string;
};

type AdminCrudListTopBarProps = {
  filters: ReactNode;
  rowsPerPage: ReactNode;
};

type AdminCrudMetaProps = {
  summary: string;
  page: number;
  totalPages: number;
};

type AdminCrudPagerProps = {
  page: number;
  totalPages: number;
  isPending: boolean;
  onPrevious: () => void;
  onNext: () => void;
};

type AdminRowsPerPageProps = {
  value: number;
  options: readonly number[];
  onChange: (value: number) => void;
};

type AdminActionIconButtonProps = {
  title: string;
  tone?: "neutral" | "danger" | "brand";
  onClick: () => void;
  disabled?: boolean;
  children: ReactNode;
};

export function AdminCrudHeaderCard({
  title,
  description,
  isCreateOpen,
  onToggleCreate,
  createLabel
}: AdminCrudHeaderCardProps) {
  return (
    <section className="rounded-2xl border border-white/70 bg-white/85 p-4 shadow-soft backdrop-blur">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="text-lg font-semibold text-ink-900">{title}</h3>
          <p className="text-sm text-ink-500">{description}</p>
        </div>
        <button
          type="button"
          onClick={onToggleCreate}
          className="inline-flex items-center rounded-xl bg-aya-gradient px-4 py-2 text-sm font-semibold text-white shadow-float"
        >
          {isCreateOpen ? "Close create panel" : createLabel}
        </button>
      </div>
    </section>
  );
}

export function AdminCrudListTopBar({ filters, rowsPerPage }: AdminCrudListTopBarProps) {
  return (
    <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
      {filters}
      {rowsPerPage}
    </div>
  );
}

export function AdminRowsPerPage({ value, options, onChange }: AdminRowsPerPageProps) {
  return (
    <label className="flex items-center gap-2 text-sm text-ink-500">
      <span>Rows per page</span>
      <select
        value={value}
        onChange={(event) => onChange(Number(event.target.value))}
        className="rounded-xl border border-surface-200 bg-white px-2 py-1.5 text-sm text-ink-900 outline-none"
      >
        {options.map((size) => (
          <option key={size} value={size}>
            {size}
          </option>
        ))}
      </select>
    </label>
  );
}

export function AdminCrudMeta({ summary, page, totalPages }: AdminCrudMetaProps) {
  return (
    <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs text-ink-500">
      <p>{summary}</p>
      <p>
        Page {page} of {totalPages}
      </p>
    </div>
  );
}

export function AdminCrudPager({ page, totalPages, isPending, onPrevious, onNext }: AdminCrudPagerProps) {
  return (
    <div className="mt-4 flex items-center justify-end gap-2">
      <button
        type="button"
        onClick={onPrevious}
        disabled={isPending || page <= 1}
        className="inline-flex items-center rounded-xl border border-surface-200 bg-white px-3 py-2 text-sm font-medium text-ink-700 transition hover:bg-surface-100 disabled:cursor-not-allowed disabled:opacity-70"
      >
        Previous
      </button>
      <button
        type="button"
        onClick={onNext}
        disabled={isPending || page >= totalPages}
        className="inline-flex items-center rounded-xl border border-surface-200 bg-white px-3 py-2 text-sm font-medium text-ink-700 transition hover:bg-surface-100 disabled:cursor-not-allowed disabled:opacity-70"
      >
        Next
      </button>
    </div>
  );
}

export function AdminActionIconButton({
  title,
  tone = "neutral",
  onClick,
  disabled = false,
  children
}: AdminActionIconButtonProps) {
  const toneClass =
    tone === "danger"
      ? "border-rose-200 bg-rose-50 text-rose-700 hover:bg-rose-100"
      : tone === "brand"
      ? "border-brand-300 bg-brand-100 text-brand-700 hover:bg-brand-50"
      : "border-surface-200 bg-white text-ink-700 hover:bg-surface-100";

  return (
    <button
      type="button"
      title={title}
      aria-label={title}
      onClick={onClick}
      disabled={disabled}
      className={`inline-flex h-8 w-8 items-center justify-center rounded-lg border transition disabled:cursor-not-allowed disabled:opacity-60 ${toneClass}`}
    >
      {children}
    </button>
  );
}

export function IconPencil() {
  return (
    <svg viewBox="0 0 20 20" fill="none" className="h-4 w-4" aria-hidden="true">
      <path
        d="M12.7 3.3a1.5 1.5 0 0 1 2.1 0l1.9 1.9a1.5 1.5 0 0 1 0 2.1l-8.8 8.8-3.6.7.7-3.6 8.8-8.8Z"
        stroke="currentColor"
        strokeWidth="1.4"
      />
      <path d="m11.8 4.2 4 4" stroke="currentColor" strokeWidth="1.4" />
    </svg>
  );
}

export function IconTrash() {
  return (
    <svg viewBox="0 0 20 20" fill="none" className="h-4 w-4" aria-hidden="true">
      <path d="M4.5 5.5h11" stroke="currentColor" strokeWidth="1.4" />
      <path d="M7.5 5.5V4.2c0-.4.3-.7.7-.7h3.6c.4 0 .7.3.7.7v1.3" stroke="currentColor" strokeWidth="1.4" />
      <path
        d="m6.2 5.5.7 9.2c0 .8.7 1.3 1.5 1.3h3.2c.8 0 1.4-.5 1.5-1.3l.7-9.2"
        stroke="currentColor"
        strokeWidth="1.4"
      />
      <path d="M8.6 8.4v4.8M11.4 8.4v4.8" stroke="currentColor" strokeWidth="1.4" />
    </svg>
  );
}

export function IconChevron({ expanded }: { expanded: boolean }) {
  return (
    <svg viewBox="0 0 20 20" fill="none" className="h-4 w-4" aria-hidden="true">
      {expanded ? (
        <path d="m5.5 12.2 4.5-4.4 4.5 4.4" stroke="currentColor" strokeWidth="1.4" />
      ) : (
        <path d="m5.5 7.8 4.5 4.4 4.5-4.4" stroke="currentColor" strokeWidth="1.4" />
      )}
    </svg>
  );
}
