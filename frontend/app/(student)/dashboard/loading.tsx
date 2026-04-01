import { Card } from "@/components/Card";
import { Skeleton } from "@/components/Skeleton";

export default function Loading() {
  return (
    <div className="space-y-4 pb-4">
      <section className="grid gap-4 2xl:grid-cols-[minmax(0,1.2fr)_minmax(320px,0.8fr)]">
        <Card className="rounded-[26px] border-none bg-gradient-to-br from-[#2a8d63] via-[#206a4d] to-[#174d39] p-5">
          <div className="space-y-3">
            <Skeleton className="h-5 w-36 bg-white/20" />
            <Skeleton className="h-8 w-56 bg-white/25" />
            <div className="grid gap-2 sm:grid-cols-3">
              <Skeleton className="h-16 rounded-xl bg-white/20" />
              <Skeleton className="h-16 rounded-xl bg-white/20" />
              <Skeleton className="h-16 rounded-xl bg-white/20" />
            </div>
            <Skeleton className="h-9 w-40 bg-white/25" />
          </div>
        </Card>

        <Card className="rounded-[24px] border-[#c5ddd0] bg-white p-5">
          <Skeleton className="h-5 w-24" />
          <Skeleton className="mt-2 h-7 w-40" />
          <Skeleton className="mt-4 h-24 w-full rounded-xl" />
          <Skeleton className="mt-3 h-9 w-36" />
        </Card>
      </section>

      <section className="grid gap-4 2xl:grid-cols-[minmax(0,1fr)_330px]">
        <Card className="rounded-[24px] border-[#c5ddd0] bg-white p-5">
          <Skeleton className="h-6 w-44" />
          <Skeleton className="mt-4 h-44 w-full" />
        </Card>

        <Card className="rounded-[24px] border-[#c5ddd0] bg-white p-5">
          <Skeleton className="h-6 w-32" />
          <div className="mt-4 space-y-2">
            <Skeleton className="h-14 w-full rounded-xl" />
            <Skeleton className="h-14 w-full rounded-xl" />
            <Skeleton className="h-14 w-full rounded-xl" />
          </div>
        </Card>
      </section>
    </div>
  );
}
