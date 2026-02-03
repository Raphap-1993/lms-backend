"use client";

import Link from "next/link";
import type { MouseEvent } from "react";

type PrimaryCTAProps = {
  label: string;
  href?: string | null;
  onClick?: (event: MouseEvent<HTMLAnchorElement | HTMLButtonElement>) => void;
  disabled?: boolean;
};

export function PrimaryCTA({ label, href, onClick, disabled }: PrimaryCTAProps) {
  const className = `inline-flex items-center justify-center rounded-xl px-4 py-2 text-sm font-semibold transition ${
    disabled
      ? "bg-surface-200 text-ink-500"
      : "bg-aya-gradient text-white shadow-float hover:translate-y-[-1px] hover:brightness-105"
  }`;

  if (href && !disabled) {
    return (
      <Link className={className} href={href} onClick={onClick}>
        {label}
      </Link>
    );
  }

  return (
    <button className={className} onClick={onClick} disabled={disabled} type="button">
      {label}
    </button>
  );
}
