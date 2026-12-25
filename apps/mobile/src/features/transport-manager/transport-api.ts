import type { QueryClient } from "@tanstack/react-query";
import type { MobileBootstrapPayload } from "@arclivo/api-client";

export type TransportVehicleStatus =
  | "AVAILABLE"
  | "ASSIGNED"
  | "UNDER_MAINTENANCE"
  | "OUT_OF_SERVICE"
  | "RETIRED";

export type TransportGpsStatus =
  | "LIVE"
  | "LAST_KNOWN"
  | "STALE"
  | "OFFLINE"
  | "UNAVAILABLE"
  | "NOT_CONFIGURED";

export interface TransportVehicleRow {
  id: string;
  branchId: string | null;
  vehicleNo: string;
  registrationNo: string;
  name: string;
  vehicleType: string;
  manufacturer: string | null;
  model: string | null;
  gpsDeviceRef?: string | null;
  passengerCapacity: number;
  allocatedSeats: number;
  fuelType: string;
  odometerKm: number;
  status: TransportVehicleStatus;
  gpsStatus: TransportGpsStatus;
  gpsFreshnessSeconds: number | null;
  lastLocation: {
    latitude: number;
    longitude: number;
    recordedAt: string;
    expiresAt: string;
  } | null;
}

export interface TransportVehicleDocRow {
  id: string;
  vehicleId: string;
  documentType: string;
  documentNumber: string | null;
  issuedAt: string | null;
  expiresAt: string | null;
  verificationStatus: "UNVERIFIED" | "VERIFIED" | "REJECTED";
  isExpired: boolean;
  isExpiringSoon: boolean;
}

export interface TransportRouteStopRow {
  id: string;
  stopId: string;
  stopOrder: number;
  pickupTime: string | null;
  dropTime: string | null;
  stop: {
    id: string;
    code: string;
    name: string;
    latitude: number | null;
    longitude: number | null;
  } | null;
}

export interface TransportRouteRow {
  id: string;
  branchId: string | null;
  vehicleId: string;
  code: string;
  name: string;
  version: number;
  serviceDays: number[];
  effectiveFrom: string;
  effectiveUntil: string | null;
  isActive: boolean;
  supersedesRouteId: string | null;
  activeStudentCount: number;
  stops: TransportRouteStopRow[];
}

export interface TransportAllocationRow {
  id: string;
  branchId: string | null;
  studentId: string;
  studentName: string | null;
  admissionNumber: string | null;
  className: string | null;
  sectionName: string | null;
  academicSessionId: string;
  routeId: string;
  pickupRouteStopId: string | null;
  dropRouteStopId: string | null;
  serviceMode: "PICKUP" | "DROP" | "BOTH";
  status: "ACTIVE" | "SUSPENDED" | "CANCELLED" | "COMPLETED";
  effectiveFrom: string;
  effectiveUntil: string | null;
  earlyDepartureReleasedAt: string | null;
}

export interface TransportTripEventRow {
  id: string;
  studentId: string;
  routeStopId: string;
  eventType: "BOARDED" | "PICKUP_ABSENT" | "DROPPED" | "EXCEPTION";
  occurredAt: string;
  reason: string | null;
}

export interface TransportTripRow {
  id: string;
  branchId: string | null;
  routeId: string;
  vehicleId: string;
  driverEmployeeId: string | null;
  attendantEmployeeId: string | null;
  tripDate: string;
  direction: "PICKUP" | "DROP";
  scheduledDepartAt: string;
  actualDepartAt: string | null;
  actualArriveAt: string | null;
  status: "SCHEDULED" | "READY" | "IN_PROGRESS" | "COMPLETED" | "DELAYED" | "CANCELLED";
  passengerEvents: TransportTripEventRow[];
}

export interface TransportCrewMember {
  id: string;
  employeeCode: string;
  displayName: string;
  designation: string | null;
  roleTag: "DRIVER" | "ATTENDANT";
  contactPhone: string | null;
  attendanceToday: string;
  onApprovedLeave: boolean;
  documents: Array<{
    id: string;
    category: string;
    title: string;
    verificationStatus: string;
    expiresAt: string | null;
    isExpiringSoon: boolean;
  }>;
}

export interface TransportExpenseRow {
  id: string;
  expenseNumber: string;
  expenseType: "FUEL" | "MAINTENANCE";
  vehicleId: string | null;
  description: string;
  transactionDate: string;
  currency: string;
  amountMinor: number;
  status: string;
}

export interface TransportComplaintRow {
  id: string;
  source: "SERVICE_REQUEST" | "INBOX";
  subject: string;
  summary: string;
  priority: string;
  status: string;
  createdAt: string;
}

export interface TransportManagerDashboardPayload {
  timezone: string;
  todayIso: string;
  currency: string;
  counts: {
    totalVehicles: number;
    activeVehicles: number;
    availableVehicles: number;
    maintenanceVehicles: number;
    outOfServiceVehicles: number;
    activeRoutes: number;
    runningTrips: number;
    delayedTrips: number;
    scheduledDepartures: number;
    studentsAssigned: number;
    studentsOnboard: number;
    availableDrivers: number;
    pendingComplaints: number;
    expiringDocuments: number;
    unresolvedExceptions: number;
    upcomingEventsCount: number;
    pendingTasksCount: number;
  };
  gps: {
    configured: boolean;
    liveVehicleCount: number;
    providerNotice: string;
  };
  vehicles: TransportVehicleRow[];
  vehicleDocuments: TransportVehicleDocRow[];
  routes: TransportRouteRow[];
  allocations: TransportAllocationRow[];
  trips: TransportTripRow[];
  crew: TransportCrewMember[];
  expenses: TransportExpenseRow[];
  feeSummary: {
    allocatedStudentsWithInvoices: number;
    totalBilledMinor: number;
    outstandingMinor: number;
    currency: string;
  };
  complaints: TransportComplaintRow[];
  pendingTasks: Array<{ id: string; category: string; title: string; subtitle?: string }>;
  kpiOverview?: {
    totalVehicles: number;
    activeVehicles: number;
    availableVehicles: number;
    vehiclesUnderMaintenance: number;
    unavailableVehicles: number;
    totalDrivers: number;
    availableDrivers: number;
    driversOnLeave: number;
    totalConductors: number;
    activeRoutes: number;
    totalTransportStudents: number;
    scheduledTrips: number;
    runningTrips: number;
    completedTrips: number;
    delayedTrips: number;
    studentsPickedUp: number;
    studentsDropped: number;
    pendingAttendanceRecords: number;
    gpsOfflineVehicles: number;
    pendingTransportRequests: number;
  };
  alertCategories?: {
    delayedBus: number;
    gpsUnavailable: number;
    vehicleBreakdown: number;
    driverUnavailable: number;
    vehicleDocExpiry: number;
    driverDocExpiry: number;
    maintenanceOverdue: number;
    capacityConflict: number;
    incompleteHandover: number;
    unresolvedComplaint: number;
    emergencyNotification: number;
  };
  extendedCollections?: {
    stops: Array<{ id: string; code: string; name: string; landmark?: string | null; locality?: string | null; address?: string | null; latitude?: unknown; longitude?: unknown; feeCategoryCode?: string | null; isActive: boolean }>;
    fuelLogs: Array<Record<string, unknown>>;
    maintenanceRecords: Array<Record<string, unknown>>;
    expenseEntries: Array<Record<string, unknown>>;
    emergencies: Array<Record<string, unknown>>;
    incidents: Array<Record<string, unknown>>;
    complaints: Array<Record<string, unknown>>;
    requests: Array<Record<string, unknown>>;
    staffVerifications: Array<Record<string, unknown>>;
    schoolEvents: Array<Record<string, unknown>>;
  };
}

export function hasTransportPermission(
  bootstrap: MobileBootstrapPayload | null | undefined,
  ...keys: string[]
): boolean {
  if (!bootstrap) return false;
  const set = new Set(bootstrap.capabilities.permissions ?? []);
  return keys.some((k) => set.has(k));
}

export function isPureTransportManagerRole(
  bootstrap: MobileBootstrapPayload | null | undefined,
): boolean {
  if (!bootstrap) return false;
  const roleKeys = new Set((bootstrap.workspaces.roleKeys ?? []).map((k) => k.toUpperCase()));
  const roleNames = new Set((bootstrap.workspaces.roleNames ?? []).map((n) => n.trim().toUpperCase()));
  const hasBroader =
    roleKeys.has("SCHOOL_OWNER") ||
    roleKeys.has("SCHOOL_ADMIN") ||
    roleKeys.has("BRANCH_ADMIN") ||
    roleKeys.has("PRINCIPAL") ||
    roleKeys.has("VICE_PRINCIPAL") ||
    roleKeys.has("ACCOUNTANT") ||
    roleKeys.has("HR_MANAGER") ||
    roleNames.has("SCHOOL OWNER") ||
    roleNames.has("SCHOOL ADMIN") ||
    roleNames.has("BRANCH ADMIN") ||
    roleNames.has("PRINCIPAL");
  if (hasBroader) return false;
  return roleKeys.has("TRANSPORT_MANAGER") || roleNames.has("TRANSPORT MANAGER");
}

export function isTransportManagerAuthorized(
  bootstrap: MobileBootstrapPayload | null | undefined,
): boolean {
  if (!bootstrap) return false;
  const roleKeys = new Set((bootstrap.workspaces.roleKeys ?? []).map((k) => k.toUpperCase()));
  const roleNames = new Set((bootstrap.workspaces.roleNames ?? []).map((n) => n.trim().toUpperCase()));
  const isPureDriverOrAttendant =
    (roleKeys.has("TRANSPORT_DRIVER") ||
      roleKeys.has("DRIVER") ||
      roleKeys.has("BUS_ATTENDANT") ||
      roleNames.has("DRIVER") ||
      roleNames.has("TRANSPORT DRIVER") ||
      roleNames.has("BUS ATTENDANT")) &&
    !roleKeys.has("TRANSPORT_MANAGER") &&
    !roleNames.has("TRANSPORT MANAGER") &&
    !hasTransportPermission(
      bootstrap,
      "transport.manage_vehicles",
      "transport.manage_routes",
      "transport.manage_drivers",
    );
  if (isPureDriverOrAttendant) return false;

  return (
    isPureTransportManagerRole(bootstrap) ||
    roleKeys.has("SCHOOL_OWNER") ||
    roleKeys.has("SCHOOL_ADMIN") ||
    roleKeys.has("BRANCH_ADMIN") ||
    roleKeys.has("PRINCIPAL") ||
    hasTransportPermission(
      bootstrap,
      "transport.manage_vehicles",
      "transport.manage_routes",
      "transport.manage_drivers",
      "transport.assign_students",
      "transport.manage_trips",
    )
  );
}

export function invalidateTransportManager(queryClient: QueryClient): void {
  void queryClient.invalidateQueries({ queryKey: ["transport-manager-dashboard"] });
  void queryClient.invalidateQueries({ queryKey: ["ops-transport-students"] });
}

export function computeSeatOccupancy(capacity: number, allocated: number) {
  const safeCap = Math.max(0, capacity);
  const safeAlloc = Math.max(0, allocated);
  return {
    totalSeats: safeCap,
    allocatedSeats: safeAlloc,
    availableSeats: Math.max(0, safeCap - safeAlloc),
    occupancyPercent: safeCap > 0 ? Math.min(100, Math.round((safeAlloc / safeCap) * 100)) : 0,
    overbooked: safeAlloc > safeCap,
  };
}

export function detectDriverDutyOverlap(
  trips: TransportTripRow[],
  candidateDriverId: string | null | undefined,
  tripDate: string,
  scheduledDepartAtIso: string,
): TransportTripRow | null {
  if (!candidateDriverId) return null;
  const targetMs = Date.parse(scheduledDepartAtIso);
  if (!Number.isFinite(targetMs)) return null;
  return (
    trips.find((t) => {
      if (t.driverEmployeeId !== candidateDriverId) return false;
      if (t.tripDate !== tripDate) return false;
      if (t.status === "CANCELLED" || t.status === "COMPLETED") return false;
      const existingMs = Date.parse(t.scheduledDepartAt);
      return Number.isFinite(existingMs) && Math.abs(existingMs - targetMs) < 90 * 60_000;
    }) ?? null
  );
}

export function isVehicleSchedulable(status: TransportVehicleStatus): boolean {
  return status === "AVAILABLE" || status === "ASSIGNED";
}

export interface TransportAttentionItem {
  id: string;
  title: string;
  subtitle: string;
  tone: "error" | "warning" | "accent";
  route: string;
}

export function buildTransportNeedsAttention(
  payload: TransportManagerDashboardPayload,
): TransportAttentionItem[] {
  const items: TransportAttentionItem[] = [];

  if (payload.counts.delayedTrips > 0) {
    items.push({
      id: "delayed-trips",
      title: `${payload.counts.delayedTrips} delayed trip(s)`,
      subtitle: "Review delay reason, driver status, or reassign vehicle",
      tone: "error",
      route: "/(transport)/trips",
    });
  }

  const unassignedToday = payload.trips.filter(
    (t) =>
      t.tripDate === payload.todayIso &&
      !t.driverEmployeeId &&
      t.status !== "CANCELLED" &&
      t.status !== "COMPLETED",
  );
  if (unassignedToday.length > 0) {
    items.push({
      id: "unassigned-trips",
      title: `${unassignedToday.length} trip(s) missing driver`,
      subtitle: "Assign an active, non-leave driver before departure",
      tone: "warning",
      route: "/(transport)/trips",
    });
  }

  const overbooked = payload.routes.filter(
    (r) =>
      r.isActive &&
      r.activeStudentCount >
        (payload.vehicles.find((v) => v.id === r.vehicleId)?.passengerCapacity ?? 0),
  );
  if (overbooked.length > 0) {
    items.push({
      id: "capacity-exceeded",
      title: `${overbooked.length} route(s) at or above seat limit`,
      subtitle: overbooked.map((r) => r.code).join(", "),
      tone: "error",
      route: "/(transport)/allocations",
    });
  }

  if (payload.counts.unresolvedExceptions > 0) {
    items.push({
      id: "passenger-exceptions",
      title: `${payload.counts.unresolvedExceptions} passenger exception event(s)`,
      subtitle: "Check manifest handovers and incident notes",
      tone: "warning",
      route: "/(transport)/trips",
    });
  }

  if (payload.counts.expiringDocuments > 0) {
    items.push({
      id: "expiring-docs",
      title: `${payload.counts.expiringDocuments} document(s) expired or expiring within 30d`,
      subtitle: "Insurance, permit, fitness, or licence requires renewal",
      tone: "warning",
      route: "/(transport)/vehicles",
    });
  }

  if (!payload.gps.configured) {
    items.push({
      id: "gps-unconfigured",
      title: "GPS provider not configured",
      subtitle: "Live tracking shows offline/unavailable until device key is enabled",
      tone: "accent",
      route: "/(transport)/live-map",
    });
  }

  if (payload.counts.maintenanceVehicles > 0 || payload.counts.outOfServiceVehicles > 0) {
    items.push({
      id: "maintenance-vehicles",
      title: `${payload.counts.maintenanceVehicles + payload.counts.outOfServiceVehicles} vehicle(s) out of active pool`,
      subtitle: "Verify replacement vehicle coverage on scheduled routes",
      tone: "warning",
      route: "/(transport)/maintenance-fuel",
    });
  }

  if (payload.counts.pendingComplaints > 0) {
    items.push({
      id: "complaints",
      title: `${payload.counts.pendingComplaints} open transport complaint(s)`,
      subtitle: "Follow up without exposing unrelated family details",
      tone: "accent",
      route: "/(transport)/complaints-alerts",
    });
  }

  return items;
}

export function formatTransportMoney(minor: number, currency = "INR"): string {
  const symbol = currency === "INR" ? "₹" : `${currency} `;
  const major = (minor / 100).toFixed(2);
  return `${symbol}${major}`;
}

export * from "./transport-api-extended";
