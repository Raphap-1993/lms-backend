import Link from "next/link";

import { Card } from "@/components/Card";

type PageStateAction = {
  href: string;
  label: string;
};

type PageStateProps = {
  title: string;
  description: string;
  tone?: "info" | "error";
  action?: PageStateAction;
};

export function PageState({ title, description, tone = "info", action }: PageStateProps) {
  const titleClassName = tone === "error" ? "text-rose-700" : "text-ink-900";
  const descriptionClassName = tone === "error" ? "text-rose-600" : "text-ink-500";

  return (
    <Card>
      <div className="space-y-3">
        <h2 className={`text-2xl font-semibold ${titleClassName}`}>{title}</h2>
        <p className={`text-sm ${descriptionClassName}`}>{description}</p>
        {action && (
          <Link
            href={action.href}
            className="inline-flex items-center rounded-xl border border-surface-200 bg-white/80 px-3 py-2 text-sm font-medium text-ink-700 transition hover:bg-surface-100"
          >
            {action.label}
          </Link>
        )}
      </div>
    </Card>
  );
}
