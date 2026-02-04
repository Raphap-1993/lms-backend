import { WorkspaceCompactCardsSkeleton, WorkspaceHeaderSkeleton } from "@/components/WorkspaceLoading";

export default function Loading() {
  return (
    <div className="space-y-6">
      <WorkspaceHeaderSkeleton titleClassName="w-56" descriptionClassName="w-44" />
      <WorkspaceCompactCardsSkeleton cards={2} />
    </div>
  );
}
