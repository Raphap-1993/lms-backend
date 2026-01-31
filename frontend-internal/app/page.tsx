import { Card } from "@/components/Card";

export default function InternalHome() {
  return (
    <Card>
      <h1 className="text-2xl font-semibold text-ink-900">Internal dashboards</h1>
      <p className="mt-2 text-sm text-ink-500">
        Use <span className="font-medium text-ink-900">/admin</span> or{" "}
        <span className="font-medium text-ink-900">/instructor</span> with the required IDs.
      </p>
    </Card>
  );
}
