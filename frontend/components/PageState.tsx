import Link from "next/link";
import { AlertTriangle } from "lucide-react";

import { Card } from "@/components/Card";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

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
  return (
    <Card>
      <div className="space-y-4">
        <Alert variant={tone === "error" ? "destructive" : "aya"}>
          {tone === "error" && <AlertTriangle className="h-4 w-4" />}
          <AlertTitle className="text-base font-semibold">{title}</AlertTitle>
          <AlertDescription>{description}</AlertDescription>
        </Alert>
        {action && (
          <Link href={action.href} className={cn(buttonVariants({ variant: "aya-soft" }))}>
            {action.label}
          </Link>
        )}
      </div>
    </Card>
  );
}
