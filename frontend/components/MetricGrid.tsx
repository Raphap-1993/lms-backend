type MetricItem = {
  label: string;
  value: string | number;
  note?: string;
};

type MetricGridProps = {
  items: MetricItem[];
  compact?: boolean;
  variant?: "default" | "student_aya";
};

export function MetricGrid({ items, compact = false, variant = "default" }: MetricGridProps) {
  const isStudentAya = variant === "student_aya";
  return (
    <div className={`grid gap-2 sm:grid-cols-2 xl:grid-cols-3 ${compact ? "text-sm" : ""}`}>
      {items.map((item) => (
        <article
          key={item.label}
          className={`rounded-xl px-3 py-2.5 ${
            isStudentAya ? "border border-[#c2dacd] bg-[#eff7f2]" : "border border-border bg-muted/30"
          }`}
        >
          <p className={`text-[11px] uppercase tracking-[0.12em] ${isStudentAya ? "text-[#5e766b]" : "text-muted-foreground"}`}>
            {item.label}
          </p>
          <p className={`mt-1 text-lg font-semibold ${isStudentAya ? "text-[#173f35]" : "text-foreground"}`}>{item.value}</p>
          {item.note && (
            <p className={`mt-0.5 text-xs ${isStudentAya ? "text-[#6a8278]" : "text-muted-foreground"}`}>{item.note}</p>
          )}
        </article>
      ))}
    </div>
  );
}
