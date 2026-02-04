import { Card } from "@/components/Card";
import { Skeleton } from "@/components/Skeleton";

export default function Loading() {
  return (
    <div className="space-y-8">
      <header className="space-y-2">
        <Skeleton className="h-7 w-40" />
        <Skeleton className="h-4 w-80" />
      </header>

      <Card>
        <div className="space-y-3">
          {Array.from({ length: 4 }).map((_, index) => (
            <div key={index} className="rounded-xl border border-surface-200 px-4 py-3">
              <Skeleton className="h-4 w-56" />
              <Skeleton className="mt-2 h-3 w-full" />
            </div>
          ))}
        </div>
      </Card>
    </div>
  );
}

