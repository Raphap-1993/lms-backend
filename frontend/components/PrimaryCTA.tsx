"use client";

import Link from "next/link";
import type { MouseEvent } from "react";

import { Button, buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

type PrimaryCTAProps = {
  label: string;
  href?: string | null;
  onClick?: (event: MouseEvent<HTMLAnchorElement | HTMLButtonElement>) => void;
  disabled?: boolean;
  variant?: "default" | "aya-solid";
};

export function PrimaryCTA({ label, href, onClick, disabled, variant = "default" }: PrimaryCTAProps) {
  const resolvedVariant: "default" | "secondary" | "aya" =
    disabled ? "secondary" : variant === "aya-solid" ? "aya" : "default";

  if (href && !disabled) {
    return (
      <Link className={cn(buttonVariants({ variant: resolvedVariant }))} href={href} onClick={onClick}>
        {label}
      </Link>
    );
  }

  return (
    <Button variant={resolvedVariant} onClick={onClick} disabled={disabled} type="button">
      {label}
    </Button>
  );
}
