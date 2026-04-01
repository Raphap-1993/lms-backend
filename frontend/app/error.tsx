"use client";

import { useEffect } from "react";

import { Card } from "@/components/Card";
import { PrimaryCTA } from "@/components/PrimaryCTA";

export default function GlobalError({
  error
}: {
  error: Error & { digest?: string };
}) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <div className="mx-auto w-full max-w-3xl px-4 py-10 sm:px-6 sm:py-12">
      <div className="space-y-6">
        <Card>
          <div className="space-y-2">
            <h1 className="text-2xl font-semibold text-ink-900">Something went wrong</h1>
            <p className="text-sm text-ink-500">Reload the page to continue.</p>
          </div>
        </Card>
        <PrimaryCTA label="Reload" onClick={() => window.location.reload()} />
      </div>
    </div>
  );
}
