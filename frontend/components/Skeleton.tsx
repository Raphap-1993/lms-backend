import { Skeleton as UiSkeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";

type SkeletonProps = {
  className: string;
};

export function Skeleton({ className }: SkeletonProps) {
  return <UiSkeleton aria-hidden="true" className={cn(className)} />;
}
