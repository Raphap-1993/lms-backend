type Status =
  | "published"
  | "draft"
  | "ready"
  | "incomplete"
  | "blocked";

const styles: Record<Status, string> = {
  published: "bg-emerald-100 text-emerald-900",
  draft: "bg-surface-100 text-ink-700",
  ready: "bg-emerald-100 text-emerald-900",
  incomplete: "bg-amber-100 text-amber-900",
  blocked: "bg-amber-100 text-amber-900"
};

const labels: Record<Status, string> = {
  published: "Published",
  draft: "Draft",
  ready: "Ready",
  incomplete: "Incomplete",
  blocked: "Blocked"
};

export function StatusBadge({ status }: { status: Status }) {
  return (
    <span className={`inline-flex items-center rounded-full px-3 py-1 text-xs font-semibold ${styles[status]}`}>
      {labels[status]}
    </span>
  );
}
