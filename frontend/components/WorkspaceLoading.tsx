import { Card } from "@/components/Card";
import { Skeleton } from "@/components/Skeleton";

type WorkspaceHeaderSkeletonProps = {
  titleClassName?: string;
  descriptionClassName?: string;
  showAction?: boolean;
};

export function WorkspaceHeaderSkeleton({
  titleClassName = "w-56",
  descriptionClassName = "w-64",
  showAction = false
}: WorkspaceHeaderSkeletonProps) {
  return (
    <header className="flex flex-wrap items-start justify-between gap-3">
      <div className="space-y-2">
        <Skeleton className="h-3 w-24" />
        <Skeleton className={`h-7 ${titleClassName}`} />
        <Skeleton className={`h-4 ${descriptionClassName}`} />
      </div>
      {showAction && <Skeleton className="h-9 w-36" />}
    </header>
  );
}

export function WorkspaceCardRowsSkeleton({ rows = 4 }: { rows?: number }) {
  return (
    <Card>
      <div className="space-y-3">
        {Array.from({ length: rows }).map((_, index) => (
          <div key={index} className="rounded-xl border border-surface-200 px-4 py-3">
            <Skeleton className="h-4 w-56" />
            <Skeleton className="mt-2 h-3 w-72" />
          </div>
        ))}
      </div>
    </Card>
  );
}

export function WorkspaceCompactCardsSkeleton({ cards = 3 }: { cards?: number }) {
  return (
    <div className="space-y-3">
      {Array.from({ length: cards }).map((_, index) => (
        <Card key={index}>
          <div className="flex items-start justify-between gap-4">
            <div className="space-y-2">
              <Skeleton className="h-4 w-20" />
              <Skeleton className="h-5 w-48" />
            </div>
            <Skeleton className="h-6 w-20" />
          </div>
          <div className="mt-4 grid gap-2 sm:grid-cols-2">
            <Skeleton className="h-3 w-32" />
            <Skeleton className="h-3 w-32" />
            <Skeleton className="h-3 w-32" />
            <Skeleton className="h-3 w-32" />
          </div>
        </Card>
      ))}
    </div>
  );
}
