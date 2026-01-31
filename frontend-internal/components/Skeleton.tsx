type SkeletonProps = {
  className: string;
};

export function Skeleton({ className }: SkeletonProps) {
  return <div aria-hidden="true" className={`rounded-md bg-surface-200 ${className}`} />;
}
