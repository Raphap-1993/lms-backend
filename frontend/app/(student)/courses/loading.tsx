import { Card } from "@/components/Card";
import { Skeleton } from "@/components/Skeleton";

export default function Loading() {
  return (
    <div className="space-y-4 pb-4">
      <Skeleton className="h-16 w-full rounded-2xl" />

      <section className="grid gap-4 2xl:grid-cols-[minmax(0,1.2fr)_minmax(320px,0.8fr)]">
        <Card className="rounded-[24px] border-[#c5ddd0] bg-white p-5">
          <Skeleton className="h-7 w-56" />
          <Skeleton className="mt-3 h-2.5 w-full" />
          <Skeleton className="mt-1 h-4 w-24" />
          <Skeleton className="mt-4 h-16 w-full rounded-xl" />
          <Skeleton className="mt-3 h-9 w-40" />
        </Card>
        <Card className="rounded-[24px] border-[#c5ddd0] bg-white p-5">
          <Skeleton className="h-5 w-32" />
          <div className="mt-3 space-y-2">
            <Skeleton className="h-10 w-full rounded-xl" />
            <Skeleton className="h-10 w-full rounded-xl" />
            <Skeleton className="h-10 w-full rounded-xl" />
          </div>
        </Card>
      </section>

      <Card className="rounded-[24px] border-[#c5ddd0] bg-white p-5">
        <Skeleton className="h-48 w-full" />
      </Card>
    </div>
  );
}
