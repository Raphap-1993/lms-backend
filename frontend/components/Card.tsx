import type { ReactNode } from "react";

import { Card as UiCard } from "@/components/ui/card";
import { cn } from "@/lib/utils";

type CardProps = {
  children: ReactNode;
  className?: string;
};

export function Card({ children, className }: CardProps) {
  return <UiCard className={cn("rounded-2xl border-border/70 bg-card/95 p-6 shadow-sm", className)}>{children}</UiCard>;
}
