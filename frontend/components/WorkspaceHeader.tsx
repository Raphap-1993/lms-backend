import type { ReactNode } from "react";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

type WorkspaceHeaderProps = {
  title: string;
  description?: string;
  eyebrow?: string;
  actions?: ReactNode;
  variant?: "default" | "student_aya";
};

export function WorkspaceHeader({
  title,
  description,
  eyebrow,
  actions,
  variant = "default"
}: WorkspaceHeaderProps) {
  const isStudentAya = variant === "student_aya";
  return (
    <header className="flex flex-wrap items-start justify-between gap-3">
      <div>
        {eyebrow && (
          <Badge
            variant="outline"
            className={cn(
              "mb-2 rounded-full border px-2.5 py-0.5 text-[10px] uppercase tracking-[0.12em]",
              isStudentAya ? "border-[#c2dacd] bg-[#eef6f1] text-[#436259]" : "border-border bg-muted text-muted-foreground"
            )}
          >
            {eyebrow}
          </Badge>
        )}
        <h2 className={cn("text-2xl font-semibold", isStudentAya ? "text-[#173f35]" : "text-foreground")}>{title}</h2>
        {description && (
          <p className={cn("mt-1 text-sm", isStudentAya ? "text-[#61796d]" : "text-muted-foreground")}>{description}</p>
        )}
      </div>
      {actions && <div className="flex items-center gap-2">{actions}</div>}
    </header>
  );
}
