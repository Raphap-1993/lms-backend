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
