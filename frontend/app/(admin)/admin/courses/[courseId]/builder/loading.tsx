import { WorkspaceCardRowsSkeleton, WorkspaceHeaderSkeleton } from "@/components/WorkspaceLoading";

export default function AdminCourseBuilderLoading() {
  return (
    <div className="space-y-6">
      <WorkspaceHeaderSkeleton titleClassName="w-72" descriptionClassName="w-96" />
      <WorkspaceCardRowsSkeleton rows={3} />
    </div>
  );
}
