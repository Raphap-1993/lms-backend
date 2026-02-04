import { WorkspaceCardRowsSkeleton, WorkspaceHeaderSkeleton } from "@/components/WorkspaceLoading";

export default function Loading() {
  return (
    <div className="space-y-6">
      <WorkspaceHeaderSkeleton titleClassName="w-44" descriptionClassName="w-48" />
      <WorkspaceCardRowsSkeleton rows={4} />
    </div>
  );
}
