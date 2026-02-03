import { Card } from "@/components/Card";
import { Skeleton } from "@/components/Skeleton";

export default function Loading() {
  return (
    <div className="space-y-8">
      <header className="space-y-3">
        <Skeleton className="h-7 w-56" />
        <Skeleton className="h-4 w-20" />
      </header>

      <Card>
        <Skeleton className="h-64 w-full" />
      </Card>

      <div className="flex items-center gap-3">
        <Skeleton className="h-9 w-32" />
      </div>
    </div>
  );
}
