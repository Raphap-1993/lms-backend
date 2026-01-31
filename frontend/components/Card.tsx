import type { ReactNode } from "react";

export function Card({ children }: { children: ReactNode }) {
  return (
    <div className="rounded-xl border border-surface-200 bg-white p-6 shadow-sm">
      {children}
    </div>
  );
}
