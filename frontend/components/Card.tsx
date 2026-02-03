import type { ReactNode } from "react";

export function Card({ children }: { children: ReactNode }) {
  return (
    <div className="rounded-2xl border border-white/70 bg-white/85 p-6 shadow-soft backdrop-blur">
      {children}
    </div>
  );
}
