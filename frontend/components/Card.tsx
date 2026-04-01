import type { ReactNode } from "react";

import { Card as UiCard } from "@/components/ui/card";
import { cn } from "@/lib/utils";

type CardProps = {
  children: ReactNode;
  className?: string;
};

export function Card({ children, className }: CardProps) {
  return (
    <UiCard className={cn("min-w-0 rounded-2xl border-border/70 bg-card/95 p-5 shadow-sm sm:p-6", className)}>
      {children}
    </UiCard>
  );
}
