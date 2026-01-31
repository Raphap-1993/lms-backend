import { Card } from "@/components/Card";
import { Skeleton } from "@/components/Skeleton";

export default function Loading() {
  return (
    <div className="space-y-10">
      <header className="space-y-3">
        <Skeleton className="h-7 w-56" />
        <Skeleton className="h-4 w-32" />
        <Skeleton className="h-9 w-40" />
      </header>

      <div className="space-y-6">
        {Array.from({ length: 2 }).map((_, sectionIndex) => (
          <Card key={sectionIndex}>
            <div className="space-y-2">
              <Skeleton className="h-3 w-20" />
              <Skeleton className="h-5 w-48" />
            </div>
            <div className="mt-6 space-y-3">
              {Array.from({ length: 3 }).map((__, lessonIndex) => (
                <div
                  key={lessonIndex}
                  className="flex items-center justify-between rounded-xl border border-surface-200 px-4 py-3"
                >
                  <div className="flex items-center gap-3">
                    <Skeleton className="h-5 w-5 rounded-full" />
                    <div className="space-y-2">
                      <Skeleton className="h-4 w-40" />
                      <Skeleton className="h-3 w-20" />
                    </div>
                  </div>
                  <div className="flex items-center gap-3">
                    <Skeleton className="h-6 w-20" />
                  </div>
                </div>
              ))}
            </div>
          </Card>
        ))}
      </div>
    </div>
  );
}
