import { WorkspaceCardRowsSkeleton, WorkspaceHeaderSkeleton } from "@/components/WorkspaceLoading";

export default function Loading() {
  return (
    <div className="space-y-6">
      <WorkspaceHeaderSkeleton titleClassName="w-48" descriptionClassName="w-64" />
      <WorkspaceCardRowsSkeleton rows={4} />
    </div>
  );
}
