import type {
  AvailabilityHistorySlot,
  PublicServiceState,
  PublicServiceStatusItem,
} from "./status-types";

export const DEFAULT_STALE_THRESHOLD_MS = 10 * 60 * 1000;

export const ALLOWLISTED_MONITORED_SERVICE_KEYS = [
  "public-website",
  "school-erp",
  "authentication",
  "website-builder",
  "website-delivery",
  "mobile-services",
  "portals",
  "background-workers",
] as const;

export type MonitoredServiceKey = (typeof ALLOWLISTED_MONITORED_SERVICE_KEYS)[number];

export function classifyServiceObservation(input: {
  monitoringConfigured: boolean;
  maintenanceActive?: boolean;
  snapshotState?: string | null;
  measuredAtMs?: number | null;
  nowMs?: number;
  staleThresholdMs?: number;
}): { state: PublicServiceState; stale: boolean } {
  if (input.maintenanceActive) {
    return { state: "MAINTENANCE", stale: false };
  }

  if (!input.monitoringConfigured) {
    return { state: "NOT_MONITORED", stale: false };
  }

  if (!input.snapshotState || !input.measuredAtMs) {
    return { state: "UNKNOWN", stale: true };
  }

  const now = input.nowMs ?? Date.now();
  const threshold = input.staleThresholdMs ?? DEFAULT_STALE_THRESHOLD_MS;
  const stale = now - input.measuredAtMs > threshold;
  if (stale) {
    return { state: "UNKNOWN", stale: true };
  }

  switch (input.snapshotState.toUpperCase()) {
    case "HEALTHY":
    case "OPERATIONAL":
      return { state: "OPERATIONAL", stale: false };
    case "DEGRADED":
      return { state: "DEGRADED", stale: false };
    case "PARTIAL_OUTAGE":
      return { state: "PARTIAL_OUTAGE", stale: false };
    case "UNAVAILABLE":
    case "MAJOR_OUTAGE":
      return { state: "MAJOR_OUTAGE", stale: false };
    case "MAINTENANCE":
      return { state: "MAINTENANCE", stale: false };
    default:
      return { state: "UNKNOWN", stale: false };
  }
}

export function deriveOverallPlatformState(
  services: readonly PublicServiceStatusItem[],
  hasActiveIncident: boolean,
): PublicServiceState {
  if (services.some((s) => s.state === "MAJOR_OUTAGE")) return "MAJOR_OUTAGE";
  if (services.some((s) => s.state === "PARTIAL_OUTAGE") || hasActiveIncident) {
    return "PARTIAL_OUTAGE";
  }
  if (services.some((s) => s.state === "DEGRADED")) return "DEGRADED";
  if (services.some((s) => s.state === "MAINTENANCE")) return "MAINTENANCE";

  const monitoredKnown = services.filter(
    (s) => s.state !== "NOT_MONITORED" && s.state !== "UNKNOWN",
  );
  if (monitoredKnown.length === 0) {
    return services.some((s) => s.state === "UNKNOWN") ? "UNKNOWN" : "NOT_MONITORED";
  }
  const unmonitoredPresent = services.some((s) => s.state === "NOT_MONITORED");
  if (monitoredKnown.length < 2 && unmonitoredPresent) {
    return "NOT_MONITORED";
  }
  if (monitoredKnown.every((s) => s.state === "OPERATIONAL")) {
    // Only return OPERATIONAL when telemetry covers monitored platform layers without stale unknown entries
    return services.every((s) => s.state === "OPERATIONAL" || s.state === "NOT_MONITORED")
      ? "OPERATIONAL"
      : "UNKNOWN";
  }
  return "UNKNOWN";
}

export function computeHonestAvailabilityHistory(input: {
  observations: readonly { state: PublicServiceState; measuredAtMs: number }[];
  slotCount: number;
  slotDurationMs: number;
  nowMs?: number;
  labelFormatter?: (index: number) => string;
}): AvailabilityHistorySlot[] {
  const now = input.nowMs ?? Date.now();
  const slots: AvailabilityHistorySlot[] = [];

  for (let i = input.slotCount - 1; i >= 0; i--) {
    const windowEnd = now - i * input.slotDurationMs;
    const windowStart = windowEnd - input.slotDurationMs;
    const matches = input.observations.filter(
      (obs) => obs.measuredAtMs >= windowStart && obs.measuredAtMs < windowEnd,
    );

    const slotLabel = input.labelFormatter
      ? input.labelFormatter(input.slotCount - i)
      : `Interval -${i}`;

    if (matches.length === 0) {
      slots.push({ slotLabel, state: "NO_DATA", observedSamples: 0 });
      continue;
    }

    let worst: PublicServiceState = "OPERATIONAL";
    for (const m of matches) {
      if (m.state === "MAJOR_OUTAGE") {
        worst = "MAJOR_OUTAGE";
        break;
      }
      if (m.state === "PARTIAL_OUTAGE") worst = "PARTIAL_OUTAGE";
      else if (m.state === "DEGRADED" && worst === "OPERATIONAL") worst = "DEGRADED";
      else if (m.state === "MAINTENANCE" && worst === "OPERATIONAL") worst = "MAINTENANCE";
      else if (m.state === "UNKNOWN" && worst === "OPERATIONAL") worst = "UNKNOWN";
    }

    slots.push({
      slotLabel,
      state: worst,
      observedSamples: matches.length,
    });
  }

  return slots;
}

export function validateAdminMonitoringAllowlist(serviceKey: string): boolean {
  return (ALLOWLISTED_MONITORED_SERVICE_KEYS as readonly string[]).includes(serviceKey);
}
