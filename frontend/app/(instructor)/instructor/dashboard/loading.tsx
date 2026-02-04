import { Card } from "@/components/Card";
import { Skeleton } from "@/components/Skeleton";
import { WorkspaceHeaderSkeleton } from "@/components/WorkspaceLoading";

export default function Loading() {
  return (
    <div className="space-y-6">
      <WorkspaceHeaderSkeleton titleClassName="w-56" descriptionClassName="w-40" />

      <Card>
        <div className="grid gap-4 sm:grid-cols-2">
          {Array.from({ length: 6 }).map((_, index) => (
            <Skeleton key={index} className="h-4 w-40" />
          ))}
        </div>
      </Card>

      <div className="space-y-3">
        {Array.from({ length: 2 }).map((_, index) => (
          <Card key={index}>
            <div className="flex items-start justify-between gap-4">
              <div className="space-y-2">
                <Skeleton className="h-4 w-20" />
                <Skeleton className="h-5 w-48" />
              </div>
              <Skeleton className="h-6 w-20" />
            </div>
            <div className="mt-4 grid gap-3 sm:grid-cols-2">
              <Skeleton className="h-4 w-32" />
              <Skeleton className="h-4 w-40" />
              <Skeleton className="h-4 w-32" />
              <Skeleton className="h-4 w-40" />
            </div>
            <div className="mt-4">
              <Skeleton className="h-4 w-60" />
            </div>
          </Card>
        ))}
      </div>
    </div>
  );
}
