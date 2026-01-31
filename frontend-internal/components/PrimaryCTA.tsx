type PrimaryCTAProps = {
  label: string;
  onClick?: () => void;
  disabled?: boolean;
};

export function PrimaryCTA({ label, onClick, disabled }: PrimaryCTAProps) {
  const className = `inline-flex items-center justify-center rounded-md px-4 py-2 text-sm font-semibold ${
    disabled ? "bg-surface-200 text-ink-500" : "bg-ink-900 text-white hover:bg-ink-700"
  }`;

  return (
    <button className={className} onClick={onClick} disabled={disabled} type="button">
      {label}
    </button>
  );
}
