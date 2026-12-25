import { hexToBytesFixed, hmacSha256Bytes, timingSafeEqualBytes } from "./hmac-sha256";
import { z } from "zod";

export const transportVehicleStatuses = [
  "AVAILABLE", "ASSIGNED", "UNDER_MAINTENANCE", "OUT_OF_SERVICE", "RETIRED",
] as const;
export type TransportVehicleStatus = (typeof transportVehicleStatuses)[number];

export const routeStopSchema = z.object({
  stopId: z.string().uuid().optional(),
  code: z.string().trim().min(1).max(32).optional(),
  name: z.string().trim().min(1).max(120).optional(),
  stopOrder: z.number().int().min(1).max(200),
  pickupTime: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/).optional(),
  dropTime: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/).optional(),
  latitude: z.number().min(-90).max(90).nullable().optional(),
  longitude: z.number().min(-180).max(180).nullable().optional(),
}).strict().superRefine((stop, context) => {
  if (!stop.stopId && (!stop.code || !stop.name)) {
    context.addIssue({ code: "custom", path: ["stopId"], message: "Select an existing stop or provide both a code and name." });
  }
});

export const createVehicleSchema = z.object({
  branchId: z.string().uuid().nullable().optional(),
  vehicleNo: z.string().trim().min(2).max(32),
  registrationNo: z.string().trim().min(3).max(32),
  name: z.string().trim().min(2).max(120),
  vehicleType: z.enum(["BUS", "VAN", "CAR", "OTHER"]),
  manufacturer: z.string().trim().max(80).optional(),
  model: z.string().trim().max(80).optional(),
  gpsDeviceRef: z.string().trim().min(2).max(100).refine((value) => !value.startsWith("driver-trip:"), "This device reference is reserved for driver phone tracking.").nullable().optional(),
  passengerCapacity: z.number().int().min(1).max(200),
  fuelType: z.enum(["DIESEL", "PETROL", "CNG", "ELECTRIC", "OTHER"]),
  odometerKm: z.number().int().min(0).max(10_000_000).default(0),
}).strict();

export const vehicleDocumentSchema = z.object({
  vehicleId: z.string().uuid(),
  fileAssetId: z.string().uuid().optional(),
  documentType: z.enum(["REGISTRATION", "INSURANCE", "FITNESS", "PERMIT", "POLLUTION", "INSPECTION", "OTHER"]),
  documentNumber: z.string().trim().max(100).optional(),
  issuedAt: z.string().date().optional(),
  expiresAt: z.string().date().optional(),
}).strict().superRefine((input, context) => {
  if (input.issuedAt && input.expiresAt && input.expiresAt < input.issuedAt) {
    context.addIssue({ code: "custom", path: ["expiresAt"], message: "Expiry date cannot precede issue date." });
  }
});

export const vehicleDocumentVerificationSchema = z.object({
  status: z.enum(["VERIFIED", "REJECTED"]),
  reason: z.string().trim().min(3).max(300),
}).strict();

export const listVehicleDocumentsQuerySchema = z.object({
  vehicleId: z.string().uuid().optional(),
  expiringWithinDays: z.coerce.number().int().min(1).max(365).optional(),
  limit: z.coerce.number().int().min(1).max(100).optional(),
}).strict();

export const createRouteSchema = z.object({
  branchId: z.string().uuid().nullable().optional(),
  vehicleId: z.string().uuid(),
  code: z.string().trim().min(2).max(32),
  name: z.string().trim().min(2).max(120),
  serviceDays: z.array(z.number().int().min(1).max(7)).min(1).max(7),
  effectiveFrom: z.string().date(),
  effectiveUntil: z.string().date().nullable().optional(),
  stops: z.array(routeStopSchema).min(2).max(100),
}).strict().superRefine((route, context) => {
  if (route.effectiveUntil && route.effectiveUntil < route.effectiveFrom) {
    context.addIssue({ code: "custom", path: ["effectiveUntil"], message: "Route end date cannot precede its start date." });
  }
  const orders = route.stops.map((stop) => stop.stopOrder);
  if (new Set(orders).size !== orders.length || !orders.includes(1)) {
    context.addIssue({ code: "custom", path: ["stops"], message: "Stop order must be unique and begin at 1." });
  }
  const codes = route.stops.map((stop) => stop.code?.toLocaleLowerCase("en-US")).filter((code): code is string => code !== undefined);
  if (new Set(codes).size !== codes.length) {
    context.addIssue({ code: "custom", path: ["stops"], message: "Stop codes must be unique within the route." });
  }
  if (new Set(route.serviceDays).size !== route.serviceDays.length) {
    context.addIssue({ code: "custom", path: ["serviceDays"], message: "Service days cannot repeat." });
  }
});

export const allocateTransportStudentSchema = z.object({
  studentId: z.string().uuid(),
  academicSessionId: z.string().uuid(),
  routeId: z.string().uuid(),
  pickupStopId: z.string().uuid().nullable().optional(),
  dropStopId: z.string().uuid().nullable().optional(),
  serviceMode: z.enum(["PICKUP", "DROP", "BOTH"]),
  effectiveFrom: z.string().date(),
  effectiveUntil: z.string().date().nullable().optional(),
  idempotencyKey: z.string().trim().min(8).max(128),
}).strict().superRefine((allocation, context) => {
  if (allocation.serviceMode !== "DROP" && !allocation.pickupStopId) {
    context.addIssue({ code: "custom", path: ["pickupStopId"], message: "A pickup stop is required for this service." });
  }
  if (allocation.serviceMode !== "PICKUP" && !allocation.dropStopId) {
    context.addIssue({ code: "custom", path: ["dropStopId"], message: "A drop stop is required for this service." });
  }
  if (allocation.effectiveUntil && allocation.effectiveUntil < allocation.effectiveFrom) {
    context.addIssue({ code: "custom", path: ["effectiveUntil"], message: "Allocation end date cannot precede its start date." });
  }
});

export const cancelTransportAllocationSchema = z.object({
  reason: z.string().trim().min(3).max(300),
}).strict();

export const tripPassengerEventSchema = z.object({
  studentId: z.string().uuid(),
  stopId: z.string().uuid(),
  eventType: z.enum(["BOARDED", "PICKUP_ABSENT", "DROPPED", "EXCEPTION"]),
  reason: z.string().trim().max(300).optional(),
  idempotencyKey: z.string().trim().min(8).max(128),
}).strict().superRefine((event, context) => {
  if (event.eventType === "EXCEPTION" && !event.reason) {
    context.addIssue({ code: "custom", path: ["reason"], message: "An exception requires a reason." });
  }
});

export const createTransportTripSchema = z.object({
  routeId: z.string().uuid(),
  tripDate: z.string().date(),
  direction: z.enum(["PICKUP", "DROP"]),
  scheduledDepartAt: z.string().datetime(),
  driverEmployeeId: z.string().uuid().optional(),
  attendantEmployeeId: z.string().uuid().optional(),
  idempotencyKey: z.string().trim().min(8).max(128),
}).strict().superRefine((trip, context) => {
  if (trip.scheduledDepartAt.slice(0, 10) !== trip.tripDate) {
    context.addIssue({ code: "custom", path: ["scheduledDepartAt"], message: "Scheduled departure must be on the trip date." });
  }
});

export const listTransportVehiclesQuerySchema = z.object({
  status: z.enum(transportVehicleStatuses).optional(),
  cursor: z.string().uuid().optional(),
  limit: z.coerce.number().int().min(1).max(100).optional(),
}).strict();

export const listTransportRoutesQuerySchema = z.object({
  cursor: z.string().uuid().optional(),
  limit: z.coerce.number().int().min(1).max(100).optional(),
}).strict();

export const listTransportAllocationsQuerySchema = z.object({
  routeId: z.string().uuid().optional(),
  cursor: z.string().uuid().optional(),
  limit: z.coerce.number().int().min(1).max(100).optional(),
}).strict();

export const listTransportTripsQuerySchema = z.object({
  date: z.string().date().optional(),
  status: z.enum(["SCHEDULED", "READY", "IN_PROGRESS", "COMPLETED", "DELAYED", "CANCELLED"]).optional(),
  limit: z.coerce.number().int().min(1).max(100).optional(),
}).strict();

export const updateVehicleSchema = z.object({
  name: z.string().trim().min(2).max(120).optional(),
  vehicleType: z.enum(["BUS", "VAN", "CAR", "OTHER"]).optional(),
  manufacturer: z.string().trim().max(80).nullable().optional(),
  model: z.string().trim().max(80).nullable().optional(),
  gpsDeviceRef: z.string().trim().min(2).max(100).refine((value) => !value.startsWith("driver-trip:"), "This device reference is reserved for driver phone tracking.").nullable().optional(),
  passengerCapacity: z.number().int().min(1).max(200).optional(),
  fuelType: z.enum(["DIESEL", "PETROL", "CNG", "ELECTRIC", "OTHER"]).optional(),
  odometerKm: z.number().int().min(0).max(10_000_000).optional(),
  status: z.enum(transportVehicleStatuses).optional(),
}).strict();

export const replaceRouteVehicleSchema = z.object({
  vehicleId: z.string().uuid(),
  reason: z.string().trim().min(3).max(300),
}).strict();

export const transportTelemetryIngestSchema = z.object({
  vehicleId: z.string().uuid(),
  deviceId: z.string().trim().min(2).max(100),
  recordedAt: z.string().datetime(),
  latitude: z.number().min(-90).max(90),
  longitude: z.number().min(-180).max(180),
  nonce: z.string().trim().min(12).max(128),
  signature: z.string().trim().regex(/^[0-9a-fA-F]{64}$/),
}).strict();

export const transportOperationalExpenseSchema = z.object({
  vehicleId: z.string().uuid(),
  expenseType: z.enum(["FUEL", "MAINTENANCE"]),
  amountMinor: z.number().int().positive().max(1_000_000_000),
  transactionDate: z.string().date(),
  odometerKm: z.number().int().min(0).max(10_000_000).optional(),
  markUnderMaintenance: z.boolean().optional(),
  description: z.string().trim().min(3).max(400),
  supportingFileId: z.string().uuid().optional(),
  idempotencyKey: z.string().trim().min(8).max(128),
}).strict();

export const updateTransportTripStatusSchema = z.object({
  status: z.enum(["READY", "IN_PROGRESS", "COMPLETED", "DELAYED", "CANCELLED"]),
  reason: z.string().trim().max(300).optional(),
}).strict().superRefine((input, context) => {
  if (["DELAYED", "CANCELLED"].includes(input.status) && !input.reason) {
    context.addIssue({ code: "custom", path: ["reason"], message: "A delay or cancellation requires a reason." });
  }
});

export function assertTransportTripTransition(current: string, next: string): void {
  const allowed: Record<string, readonly string[]> = {
    SCHEDULED: ["READY", "CANCELLED"],
    READY: ["IN_PROGRESS", "DELAYED", "CANCELLED"],
    IN_PROGRESS: ["COMPLETED", "DELAYED"],
    DELAYED: ["READY", "IN_PROGRESS", "CANCELLED"],
    COMPLETED: [],
    CANCELLED: [],
  };
  if (!allowed[current]?.includes(next)) throw new Error(`Trip cannot transition from ${current} to ${next}.`);
}

export function assertVehicleCanBeScheduled(status: string): void {
  if (status !== "AVAILABLE" && status !== "ASSIGNED") {
    throw new Error(`Vehicle with status ${status} cannot be scheduled.`);
  }
}

export function assertTransportCapacity(input: { capacity: number; activePassengers: number; requestedSeats: number }): void {
  if (![input.capacity, input.activePassengers, input.requestedSeats].every(Number.isSafeInteger) ||
      input.capacity < 0 || input.activePassengers < 0 || input.requestedSeats < 0) {
    throw new RangeError("Capacity values must be non-negative safe integers.");
  }
  if (input.activePassengers + input.requestedSeats > input.capacity) {
    throw new Error("Transport capacity would be exceeded.");
  }
}

export function sortAndValidateStops<T extends { stopOrder: number }>(stops: readonly T[]): T[] {
  const ordered = [...stops].sort((a, b) => a.stopOrder - b.stopOrder);
  if (ordered.some((stop, index) => stop.stopOrder !== index + 1)) {
    throw new Error("Route stops must have a contiguous order beginning at 1.");
  }
  return ordered;
}

export interface VerifiedTrackingEvent {
  deviceId: string;
  vehicleId: string;
  recordedAt: Date;
  latitude: number;
  longitude: number;
  nonce: string;
}

export function verifyTrackingEvent(input: {
  event: VerifiedTrackingEvent;
  signature: string;
  secret: string;
  now?: Date;
  maxAgeMs?: number;
  maxFutureSkewMs?: number;
}): boolean {
  const { event } = input;
  const now = input.now ?? new Date();
  const maxAge = input.maxAgeMs ?? 5 * 60_000;
  const futureSkew = input.maxFutureSkewMs ?? 30_000;
  const timestamp = event.recordedAt.getTime();
  if (!Number.isFinite(timestamp) || timestamp < now.getTime() - maxAge || timestamp > now.getTime() + futureSkew) return false;
  if (!Number.isFinite(event.latitude) || event.latitude < -90 || event.latitude > 90) return false;
  if (!Number.isFinite(event.longitude) || event.longitude < -180 || event.longitude > 180) return false;
  if (!event.deviceId || !event.vehicleId || event.nonce.length < 12 || event.nonce.length > 128) return false;
  const canonical = [event.deviceId, event.vehicleId, event.recordedAt.toISOString(), String(event.latitude), String(event.longitude), event.nonce].join("\n");
  const expected = hmacSha256Bytes(input.secret, canonical);
  const supplied = hexToBytesFixed(input.signature);
  return supplied !== null && timingSafeEqualBytes(supplied, expected);
}

export function computeSeatOccupancy(input: { capacity: number; activeAllocations: number }) {
  const capacity = Math.max(0, input.capacity);
  const allocatedSeats = Math.max(0, input.activeAllocations);
  const availableSeats = Math.max(0, capacity - allocatedSeats);
  const occupancyPercent = capacity > 0 ? Math.min(100, Math.round((allocatedSeats / capacity) * 100)) : 0;
  return {
    totalSeats: capacity,
    allocatedSeats,
    availableSeats,
    occupancyPercent,
    overbooked: allocatedSeats > capacity,
  };
}

export function assertReplacementVehicleCapacity(input: {
  currentActiveAllocations: number;
  newVehicleCapacity: number;
  newVehicleStatus: string;
}): void {
  assertVehicleCanBeScheduled(input.newVehicleStatus);
  assertTransportCapacity({
    capacity: input.newVehicleCapacity,
    activePassengers: input.currentActiveAllocations,
    requestedSeats: 0,
  });
}

export type TransportGpsFreshnessState =
  | "LIVE"
  | "STALE"
  | "OFFLINE"
  | "UNAVAILABLE"
  | "NOT_CONFIGURED";

export function classifyVehicleLocationStatus(
  event: { recordedAt: Date; expiresAt: Date } | null,
  options?: { configured?: boolean; now?: Date },
): { status: TransportGpsFreshnessState; freshnessSeconds: number | null } {
  const now = options?.now ?? new Date();
  const configured = options?.configured ?? false;
  if (!event) {
    return { status: configured ? "OFFLINE" : "NOT_CONFIGURED", freshnessSeconds: null };
  }
  const freshnessSeconds = Math.max(0, Math.floor((now.getTime() - event.recordedAt.getTime()) / 1000));
  if (event.expiresAt.getTime() > now.getTime()) {
    return { status: "LIVE", freshnessSeconds };
  }
  return { status: "STALE", freshnessSeconds };
}
export { reconcilePickupTrip } from "./reconciliation";
export * from "./driver-workflow";
export * from "./driver-location";

export * from "./phase10-workflows";

export * from "./driver-phase11";
export * from "./driver-intelligence";
