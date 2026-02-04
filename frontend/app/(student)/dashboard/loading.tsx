import { Card } from "@/components/Card";
import { Skeleton } from "@/components/Skeleton";
import { WorkspaceHeaderSkeleton } from "@/components/WorkspaceLoading";

export default function Loading() {
  return (
    <div className="space-y-6">
      <WorkspaceHeaderSkeleton titleClassName="w-48" descriptionClassName="w-72" />
      <div className="flex flex-wrap gap-3">
        <Skeleton className="h-7 w-28 rounded-full" />
        <Skeleton className="h-7 w-28 rounded-full" />
        <Skeleton className="h-7 w-28 rounded-full" />
      </div>

      <div className="grid gap-4">
        {Array.from({ length: 3 }).map((_, index) => (
          <Card key={index}>
            <div className="flex items-start justify-between gap-4">
              <div className="space-y-2">
                <Skeleton className="h-4 w-20" />
                <Skeleton className="h-5 w-48" />
              </div>
              <Skeleton className="h-6 w-20" />
            </div>
            <div className="mt-4 space-y-2">
              <Skeleton className="h-2 w-full" />
              <Skeleton className="h-3 w-24" />
            </div>
            <div className="mt-4 flex justify-end">
              <Skeleton className="h-9 w-28" />
            </div>
          </Card>
        ))}
      </div>
    </div>
  );
}
