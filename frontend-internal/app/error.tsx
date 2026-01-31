"use client";

import { useEffect } from "react";

import { Card } from "@/components/Card";
import { PrimaryCTA } from "@/components/PrimaryCTA";

export default function GlobalError({ error }: { error: Error }) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <div className="space-y-6">
      <Card>
        <h1 className="text-2xl font-semibold text-ink-900">Something went wrong</h1>
        <p className="mt-2 text-sm text-ink-500">Reload the page to continue.</p>
      </Card>
      <PrimaryCTA label="Reload" onClick={() => window.location.reload()} />
    </div>
  );
}
