import { Progress as UiProgress } from "@/components/ui/progress";

export function Progress({ value }: { value: number }) {
  return <UiProgress value={value} />;
}
