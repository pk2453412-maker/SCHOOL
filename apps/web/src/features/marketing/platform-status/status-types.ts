export type PublicServiceState =
  | "OPERATIONAL"
  | "DEGRADED"
  | "PARTIAL_OUTAGE"
  | "MAJOR_OUTAGE"
  | "MAINTENANCE"
  | "UNKNOWN"
  | "NOT_MONITORED";

export interface PublicServiceStatusItem {
  serviceKey: string;
  displayName: string;
  description: string;
  state: PublicServiceState;
  observationSource: string;
  observedDetail: string;
  lastCheckedAt: string | null;
  responseTimeMs: number | null;
  stale: boolean;
}

export interface AvailabilityHistorySlot {
  slotLabel: string;
  state: PublicServiceState | "NO_DATA";
  observedSamples: number;
}

export interface PublicIncidentSummary {
  id: string;
  slug: string;
  title: string;
  status: "INVESTIGATING" | "IDENTIFIED" | "MONITORING" | "RESOLVED";
  severity: string;
  affectedServices: readonly string[];
  publicSummary: string;
  detectedAt: string;
  resolvedAt: string | null;
  updates: readonly {
    id: string;
    status: string;
    publicText: string;
    createdAt: string;
  }[];
}

export interface PublicMaintenanceItem {
  id: string;
  title: string;
  description: string;
  affectedServices: readonly string[];
  plannedStart: string;
  plannedEnd: string;
  timezoneLabel: string;
  status: string;
  expectedImpact: string;
}

export interface PublicPlatformStatusSnapshot {
  generatedAt: string;
  publicStatusEnabled: boolean;
  externalCollectorConfigured: boolean;
  databaseConnected: boolean;
  overallState: PublicServiceState;
  monitoringHonestyNotice: string;
  services: readonly PublicServiceStatusItem[];
  activeIncidents: readonly PublicIncidentSummary[];
  recentIncidents: readonly PublicIncidentSummary[];
  scheduledMaintenance: readonly PublicMaintenanceItem[];
  historyByWindow: {
    "24h": readonly AvailabilityHistorySlot[];
    "7d": readonly AvailabilityHistorySlot[];
    "30d": readonly AvailabilityHistorySlot[];
  };
}
