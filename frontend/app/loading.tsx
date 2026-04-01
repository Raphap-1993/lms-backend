import { Card } from "@/components/Card";
import { Skeleton } from "@/components/Skeleton";
import { WorkspaceHeaderSkeleton } from "@/components/WorkspaceLoading";

export default function Loading() {
  return (
    <div className="mx-auto w-full max-w-3xl px-4 py-10 sm:px-6 sm:py-12">
      <div className="space-y-6">
        <WorkspaceHeaderSkeleton titleClassName="w-48" descriptionClassName="w-40" />

        <Card>
          <div className="flex flex-col gap-6">
            <div className="space-y-3">
              <Skeleton className="h-4 w-32" />
              <div className="space-y-2">
                <Skeleton className="h-2 w-full" />
                <Skeleton className="h-3 w-24" />
              </div>
            </div>

            <div className="space-y-2">
              <Skeleton className="h-4 w-24" />
              <Skeleton className="h-5 w-40" />
              <Skeleton className="h-3 w-28" />
            </div>

            <div className="flex items-center justify-between rounded-xl bg-surface-100 px-4 py-3">
              <div className="space-y-2">
                <Skeleton className="h-3 w-20" />
                <Skeleton className="h-4 w-40" />
              </div>
              <Skeleton className="h-9 w-32" />
            </div>
          </div>
        </Card>
      </div>
    </div>
  );
}
