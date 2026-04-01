"use client";

import { FormEvent, useEffect, useState } from "react";

type PickerItem = {
  id: string;
  title: string;
  subtitle?: string;
};

type PickerResult = {
  items: PickerItem[];
  page: number;
  totalPages: number;
};

type EntityPickerModalProps = {
  isOpen: boolean;
  title: string;
  searchPlaceholder: string;
  emptyLabel: string;
  onClose: () => void;
  onPick: (item: PickerItem) => void;
  fetchPage: (params: { page: number; pageSize: number; query: string | null }) => Promise<PickerResult>;
};

const PAGE_SIZE = 10;

export function EntityPickerModal({
  isOpen,
  title,
  searchPlaceholder,
  emptyLabel,
  onClose,
  onPick,
  fetchPage
}: EntityPickerModalProps) {
  const [items, setItems] = useState<PickerItem[]>([]);
  const [queryInput, setQueryInput] = useState("");
  const [appliedQuery, setAppliedQuery] = useState<string | null>(null);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [isPending, setIsPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) {
      return;
    }
    void loadItems({ page: 1, query: null });
  }, [isOpen]);

  async function loadItems(options?: { page?: number; query?: string | null }) {
    if (!isOpen) {
      return;
    }

    const targetPage = options?.page ?? page;
    const targetQuery = options?.query ?? appliedQuery;

    setIsPending(true);
    setError(null);

    try {
      const result = await fetchPage({
        page: targetPage,
        pageSize: PAGE_SIZE,
        query: targetQuery
      });
      setItems(result.items);
      setPage(result.page);
      setTotalPages(result.totalPages);
      setAppliedQuery(targetQuery);
    } catch {
      setError("Unable to load options right now.");
    } finally {
      setIsPending(false);
    }
  }

  async function handleSearch(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    await loadItems({ page: 1, query: queryInput.trim() || null });
  }

  if (!isOpen) {
    return null;
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-ink-900/35 px-3 py-4 sm:px-4 sm:py-6">
      <div className="max-h-[88vh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-white/70 bg-white p-4 shadow-soft">
        <div className="flex items-center justify-between gap-3">
          <h3 className="text-lg font-semibold text-ink-900">{title}</h3>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-surface-200 bg-white px-3 py-1.5 text-xs font-medium text-ink-700 transition hover:bg-surface-100"
          >
            Close
          </button>
        </div>

        <form className="mt-3 flex flex-col gap-2 sm:flex-row sm:items-center" onSubmit={handleSearch}>
          <input
            type="search"
            value={queryInput}
            onChange={(event) => setQueryInput(event.target.value)}
            placeholder={searchPlaceholder}
            className="w-full rounded-xl border border-surface-200 bg-white px-3 py-2 text-sm text-ink-900 outline-none"
          />
          <button
            type="submit"
            disabled={isPending}
            className="rounded-xl border border-surface-200 bg-white px-3 py-2 text-sm font-medium text-ink-700 disabled:cursor-not-allowed disabled:opacity-70"
          >
            Search
          </button>
        </form>

        {error && <p className="mt-2 text-sm text-rose-700">{error}</p>}

        <div className="mt-3 max-h-[360px] space-y-2 overflow-y-auto">
          {items.length === 0 && !isPending && (
            <p className="rounded-xl border border-surface-200 bg-surface-50 px-3 py-2 text-sm text-ink-500">
              {emptyLabel}
            </p>
          )}

          {items.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => onPick(item)}
              className="w-full rounded-xl border border-surface-200 bg-white px-3 py-2 text-left transition hover:bg-surface-50"
            >
              <p className="truncate text-sm font-semibold text-ink-900">{item.title}</p>
              <p className="truncate text-xs text-ink-500">
                {item.subtitle ?? item.id}
              </p>
            </button>
          ))}
        </div>

        <div className="mt-3 flex flex-wrap items-center justify-end gap-2">
          <button
            type="button"
            onClick={() => void loadItems({ page: page - 1, query: appliedQuery })}
            disabled={isPending || page <= 1}
            className="rounded-lg border border-surface-200 bg-white px-3 py-1.5 text-xs font-medium text-ink-700 disabled:cursor-not-allowed disabled:opacity-70"
          >
            Previous
          </button>
          <span className="text-xs text-ink-500">
            Page {page} of {totalPages}
          </span>
          <button
            type="button"
            onClick={() => void loadItems({ page: page + 1, query: appliedQuery })}
            disabled={isPending || page >= totalPages}
            className="rounded-lg border border-surface-200 bg-white px-3 py-1.5 text-xs font-medium text-ink-700 disabled:cursor-not-allowed disabled:opacity-70"
          >
            Next
          </button>
        </div>
      </div>
    </div>
  );
}
