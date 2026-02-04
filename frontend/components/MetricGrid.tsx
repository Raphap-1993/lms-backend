type MetricItem = {
  label: string;
  value: string | number;
  note?: string;
};

type MetricGridProps = {
  items: MetricItem[];
  compact?: boolean;
};

export function MetricGrid({ items, compact = false }: MetricGridProps) {
  return (
    <div className={`grid gap-2 sm:grid-cols-2 xl:grid-cols-3 ${compact ? "text-sm" : ""}`}>
      {items.map((item) => (
        <article key={item.label} className="rounded-xl border border-surface-200 bg-surface-50 px-3 py-2.5">
          <p className="text-[11px] uppercase tracking-[0.12em] text-ink-500">{item.label}</p>
          <p className="mt-1 text-lg font-semibold text-ink-900">{item.value}</p>
          {item.note && <p className="mt-0.5 text-xs text-ink-500">{item.note}</p>}
        </article>
      ))}
    </div>
  );
}
