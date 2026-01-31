import { Card } from "@/components/Card";
import { Skeleton } from "@/components/Skeleton";

export default function Loading() {
  return (
    <Card>
      <div className="space-y-3">
        <Skeleton className="h-6 w-48" />
        <Skeleton className="h-4 w-64" />
      </div>
    </Card>
  );
}
