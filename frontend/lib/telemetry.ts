type TelemetryValue = string | number | boolean | null | undefined;

type TelemetryPayload = Record<string, TelemetryValue>;

export function logTelemetry(event: string, payload: TelemetryPayload = {}): void {
  const entry = {
    scope: "frontend",
    event,
    ...payload,
    ts: new Date().toISOString()
  };

  // Structured console logs make it easy to parse in hosted logs later.
  console.info(`[telemetry] ${JSON.stringify(entry)}`);
}
