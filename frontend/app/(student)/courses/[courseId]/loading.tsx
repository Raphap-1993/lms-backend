import { Card } from "@/components/Card";
import { Skeleton } from "@/components/Skeleton";

export default function Loading() {
  return (
    <div className="space-y-4 pb-4">
      <Skeleton className="h-16 w-full rounded-2xl" />

      <div className="grid gap-4 2xl:grid-cols-[minmax(0,1fr)_320px]">
        <div className="space-y-4">
          {Array.from({ length: 2 }).map((_, sectionIndex) => (
            <Card key={sectionIndex} className="rounded-[24px] border-[#c5ddd0] bg-white p-5">
              <Skeleton className="h-5 w-44" />
              <Skeleton className="mt-3 h-32 w-full" />
            </Card>
          ))}
        </div>
        <Card className="rounded-[24px] border-[#c5ddd0] bg-white p-5">
          <Skeleton className="h-5 w-36" />
          <div className="mt-3 space-y-2">
            <Skeleton className="h-10 w-full rounded-xl" />
            <Skeleton className="h-10 w-full rounded-xl" />
            <Skeleton className="h-10 w-full rounded-xl" />
          </div>
          <Skeleton className="mt-4 h-9 w-full" />
        </Card>
      </div>
    </div>
  );
}
