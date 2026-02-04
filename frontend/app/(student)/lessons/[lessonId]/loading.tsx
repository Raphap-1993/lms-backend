import { Card } from "@/components/Card";
import { Skeleton } from "@/components/Skeleton";
import { WorkspaceHeaderSkeleton } from "@/components/WorkspaceLoading";

export default function Loading() {
  return (
    <div className="space-y-6">
      <WorkspaceHeaderSkeleton titleClassName="w-56" descriptionClassName="w-20" />

      <Card>
        <Skeleton className="h-64 w-full" />
      </Card>

      <div className="flex items-center gap-3">
        <Skeleton className="h-9 w-32" />
      </div>
    </div>
  );
}
