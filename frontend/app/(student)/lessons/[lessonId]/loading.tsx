import { Card } from "@/components/Card";
import { Skeleton } from "@/components/Skeleton";

export default function Loading() {
  return (
    <div className="space-y-4 pb-4">
      <Skeleton className="h-16 w-full rounded-2xl" />

      <div className="grid gap-4 2xl:grid-cols-[minmax(0,1fr)_330px]">
        <div className="space-y-4">
          <Card className="rounded-[24px] border-[#c5ddd0] bg-white p-5">
            <Skeleton className="h-64 w-full rounded-xl" />
          </Card>
          <Card className="rounded-[24px] border-[#c5ddd0] bg-white p-4">
            <Skeleton className="h-9 w-40" />
          </Card>
        </div>
        <Card className="rounded-[24px] border-[#c5ddd0] bg-white p-5">
          <Skeleton className="h-6 w-40" />
          <div className="mt-3 space-y-2">
            <Skeleton className="h-20 w-full rounded-xl" />
            <Skeleton className="h-20 w-full rounded-xl" />
          </div>
        </Card>
      </div>
    </div>
  );
}
