export function Progress({ value }: { value: number }) {
  const clamped = Math.min(100, Math.max(0, value));
  return (
    <div className="h-2.5 w-full rounded-full bg-surface-100">
      <div
        className="h-2.5 rounded-full bg-aya-gradient transition-all"
        style={{ width: `${clamped}%` }}
      />
    </div>
  );
}
