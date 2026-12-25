import { z } from "zod";

export const extendedTransportVehicleStatuses = [
  "AVAILABLE",
  "ASSIGNED",
  "ON_TRIP",
  "UNDER_MAINTENANCE",
  "BREAKDOWN",
  "TEMPORARILY_UNAVAILABLE",
  "OUT_OF_SERVICE",
  "RETIRED",
] as const;
export type ExtendedTransportVehicleStatus = (typeof extendedTransportVehicleStatuses)[number];

export const extendedTransportTripStatuses = [
  "DRAFT",
  "SCHEDULED",
  "AWAITING_READINESS",
  "READY",
  "IN_PROGRESS",
  "DELAYED",
  "TEMPORARILY_STOPPED",
  "ASSISTANCE_REQUIRED",
  "COMPLETED",
  "CANCELLED",
] as const;
export type ExtendedTransportTripStatus = (typeof extendedTransportTripStatuses)[number];

export const transportTripCategories = [
  "MORNING_PICKUP",
  "AFTERNOON_DROP",
  "EVENING_CLASS",
  "EXAMINATION",
  "SCHOOL_EVENT",
  "EDUCATIONAL_TRIP",
  "SPECIAL_TRANSPORT",
  "OTHER",
] as const;
export type TransportTripCategory = (typeof transportTripCategories)[number];

export const transportRouteTypes = [
  "MORNING_PICKUP",
  "AFTERNOON_DROP",
  "BOTH",
  "ADDITIONAL_CLASS",
  "SPECIAL_EVENT",
  "EXAMINATION",
  "OTHER",
] as const;
export type TransportRouteType = (typeof transportRouteTypes)[number];

export const extendedPassengerEventTypes = [
  "BOARDED",
  "PICKUP_ABSENT",
  "NOT_TRAVELLING",
  "PICKUP_CHANGED",
  "ARRIVED_AT_SCHOOL",
  "SCHOOL_BOARDED",
  "AWAITING_HANDOVER",
  "HANDED_OVER",
  "GUARDIAN_UNAVAILABLE",
  "RETURNED_TO_SCHOOL",
  "DROPPED",
  "EXCEPTION",
] as const;
export type ExtendedPassengerEventType = (typeof extendedPassengerEventTypes)[number];

export const transportVehicleDocumentTypes = [
  "REGISTRATION_CERTIFICATE",
  "INSURANCE_CERTIFICATE",
  "FITNESS_CERTIFICATE",
  "POLLUTION_CERTIFICATE",
  "TRANSPORT_PERMIT",
  "ROAD_TAX_RECEIPT",
  "MAINTENANCE_CERTIFICATE",
  "GPS_INSTALLATION_DOC",
  "CONTRACT_DOCUMENT",
  "OTHER",
] as const;

export const transportMaintenanceCategories = [
  "SCHEDULED_SERVICING",
  "PREVENTIVE",
  "BREAKDOWN_REPAIR",
  "TYRE",
  "BATTERY",
  "MECHANICAL",
  "ELECTRICAL",
  "CLEANING",
  "GPS_SERVICING",
  "OTHER",
] as const;

export const transportExpenseCategories = [
  "FUEL",
  "SERVICING",
  "REPAIRS",
  "SPARE_PARTS",
  "TYRES",
  "INSURANCE",
  "PERMITS",
  "ROAD_TAX",
  "TOLL",
  "PARKING",
  "RENTAL",
  "GPS_SUBSCRIPTION",
  "CLEANING",
  "OTHER",
] as const;

export const transportEmergencyCategories = [
  "BREAKDOWN",
  "ACCIDENT",
  "STUDENT_HEALTH",
  "HANDOVER_ISSUE",
  "MISSING_PASSENGER",
  "ROUTE_OBSTRUCTION",
  "WEATHER",
  "DRIVER_ASSISTANCE",
  "OTHER",
] as const;

export const transportIncidentCategories = [
  "ACCIDENT",
  "NEAR_MISS",
  "BREAKDOWN_STRANDING",
  "MEDICAL_EMERGENCY",
  "HANDOVER_BREACH",
  "DISCIPLINARY",
  "ROUTE_HAZARD",
  "OTHER",
] as const;

export const transportIncidentStatuses = [
  "REPORTED",
  "ACKNOWLEDGED",
  "UNDER_REVIEW",
  "ACTION_REQUIRED",
  "ESCALATED",
  "RESOLVED",
  "CLOSED",
] as const;

export const transportComplaintCategories = [
  "BUS_DELAY",
  "MISSED_PICKUP",
  "ROUTE_ISSUE",
  "STOP_ISSUE",
  "DRIVER_BEHAVIOUR",
  "CONDUCTOR_BEHAVIOUR",
  "VEHICLE_CONDITION",
  "FEE_ENQUIRY",
  "GPS_ISSUE",
  "PICKUP_DROP_ISSUE",
  "STUDENT_SAFETY",
  "OTHER",
] as const;

export const transportRequestCategories = [
  "NEW_ENROLLMENT",
  "ROUTE_CHANGE",
  "PICKUP_STOP_CHANGE",
  "DROP_STOP_CHANGE",
  "TEMPORARY_TRANSPORT",
  "TEMPORARY_SUSPENSION",
  "TRANSPORT_CANCELLATION",
  "VEHICLE_CHANGE",
  "PICKUP_TIMING_ENQUIRY",
  "FEE_ENQUIRY",
  "ADDITIONAL_STOP_REQUEST",
  "SPECIAL_PICKUP_REQUEST",
] as const;

export const transportNotificationCategories = [
  "TRIP_SCHEDULED",
  "TRIP_STARTED",
  "TRIP_COMPLETED",
  "VEHICLE_DELAY",
  "GPS_OFFLINE",
  "DRIVER_UNAVAILABLE",
  "VEHICLE_BREAKDOWN",
  "REPLACEMENT_ASSIGNED",
  "STUDENT_BOARDING_UPDATE",
  "HANDOVER_EXCEPTION",
  "INCOMPLETE_RECONCILIATION",
  "NEW_TRANSPORT_REQUEST",
  "MAINTENANCE_DUE",
  "DOCUMENT_EXPIRY",
  "PENDING_EXPENSE_APPROVAL",
  "NEW_COMPLAINT",
  "EMERGENCY_ALERT",
  "ASSIGNED_TASK",
  "SCHOOL_ANNOUNCEMENT",
] as const;

export const transportDelayReasons = [
  "TRAFFIC",
  "WEATHER",
  "ROAD_CLOSURE",
  "VEHICLE_ISSUE",
  "DRIVER_AVAILABILITY",
  "SCHOOL_SCHEDULE_CHANGE",
  "ADDITIONAL_STOP",
  "OTHER",
] as const;

export type VehicleUiStatusColor = "GREEN" | "BLUE" | "ORANGE" | "RED" | "GREY";

export function getVehicleStatusUiColor(status: string): {
  color: VehicleUiStatusColor;
  hex: string;
  label: string;
  labelHi: string;
} {
  switch (status) {
    case "AVAILABLE":
    case "ON_TRIP":
    case "IN_PROGRESS":
    case "LIVE":
      return { color: "GREEN", hex: "#16A34A", label: "Active / Operating", labelHi: "सक्रिय / सामान्य" };
    case "ASSIGNED":
    case "SCHEDULED":
    case "READY":
      return { color: "BLUE", hex: "#2563EB", label: "Scheduled / Assigned", labelHi: "निर्धारित / आवंटित" };
    case "DELAYED":
    case "UNDER_MAINTENANCE":
    case "TEMPORARILY_UNAVAILABLE":
    case "TEMPORARILY_STOPPED":
    case "AWAITING_READINESS":
    case "DELAYED_UPDATE":
      return { color: "ORANGE", hex: "#EA580C", label: "Delayed / Attention", labelHi: "विलंबित / ध्यान आवश्यक" };
    case "BREAKDOWN":
    case "ASSISTANCE_REQUIRED":
    case "CRITICAL":
    case "ACTIVE":
      return { color: "RED", hex: "#DC2626", label: "Critical Issue", labelHi: "गंभीर समस्या" };
    default:
      return { color: "GREY", hex: "#64748B", label: "Inactive / Unavailable", labelHi: "निष्क्रिय / अनुपलब्ध" };
  }
}

export const defaultPreTripChecklistTemplate = [
  { code: "DRIVER_AVAILABILITY", label: "Assigned driver available & verified", mandatory: true },
  { code: "CONDUCTOR_AVAILABILITY", label: "Conductor / bus attendant onboard", mandatory: true },
  { code: "VEHICLE_FITNESS", label: "Vehicle roadworthy (tyres, brakes, lights, horn)", mandatory: true },
  { code: "DOCUMENT_COMPLIANCE", label: "Mandatory RC, Insurance, Permit & Fitness valid", mandatory: true },
  { code: "GPS_DEVICE_CHECK", label: "GPS tracker online / device connectivity verified", mandatory: false },
  { code: "FIRST_AID_EXTINGUISHER", label: "First-aid kit & fire extinguisher present", mandatory: true },
  { code: "PASSENGER_MANIFEST", label: "Student passenger manifest synced", mandatory: true },
] as const;

export const createTransportVehicleExtendedSchema = z.object({
  branchId: z.string().uuid().optional().nullable(),
  vehicleNo: z.string().trim().min(1).max(32),
  registrationNo: z.string().trim().min(2).max(32),
  name: z.string().trim().min(2).max(120),
  vehicleType: z.enum(["BUS", "MINI_BUS", "VAN", "CAB", "CONTRACT_VEHICLE", "OTHER"]).default("BUS"),
  manufacturer: z.string().trim().max(80).optional().nullable(),
  model: z.string().trim().max(80).optional().nullable(),
  manufacturingYear: z.number().int().min(1980).max(2100).optional().nullable(),
  ownershipType: z.enum(["SCHOOL_OWNED", "LEASED", "CONTRACTED"]).default("SCHOOL_OWNED"),
  passengerCapacity: z.number().int().min(1).max(120),
  approvedStudentCapacity: z.number().int().min(1).max(120).optional().nullable(),
  fuelType: z.enum(["DIESEL", "PETROL", "CNG", "ELECTRIC", "OTHER"]).default("DIESEL"),
  odometerKm: z.number().int().min(0).max(5_000_000).default(0),
  gpsDeviceRef: z
    .string()
    .trim()
    .min(2)
    .max(100)
    .refine((value) => !value.startsWith("driver-trip:"), "This device reference is reserved for driver phone tracking.")
    .optional()
    .nullable(),
  purchaseDate: z.string().date().optional().nullable(),
  photoFileAssetId: z.string().uuid().optional().nullable(),
  assignedDriverEmployeeId: z.string().uuid().optional().nullable(),
  assignedConductorEmployeeId: z.string().uuid().optional().nullable(),
  status: z.enum(extendedTransportVehicleStatuses).default("AVAILABLE"),
  remarks: z.string().trim().max(500).optional().nullable(),
});

export const updateTransportVehicleExtendedSchema = createTransportVehicleExtendedSchema.partial().omit({
  vehicleNo: true,
});

export const createTransportDocumentExtendedSchema = z.object({
  vehicleId: z.string().uuid(),
  documentType: z.enum(transportVehicleDocumentTypes),
  documentNumber: z.string().trim().max(100).optional().nullable(),
  issuingAuthority: z.string().trim().max(120).optional().nullable(),
  issuedAt: z.string().date().optional().nullable(),
  expiresAt: z.string().date().optional().nullable(),
  fileAssetId: z.string().uuid().optional().nullable(),
  supersedesDocumentId: z.string().uuid().optional().nullable(),
  remarks: z.string().trim().max(400).optional().nullable(),
  reminderDays: z.array(z.number().int().min(1).max(180)).min(1).max(8).optional(),
});

export const createTransportStopExtendedSchema = z.object({
  branchId: z.string().uuid().optional().nullable(),
  code: z.string().trim().min(1).max(32),
  name: z.string().trim().min(2).max(120),
  landmark: z.string().trim().max(160).optional().nullable(),
  locality: z.string().trim().max(120).optional().nullable(),
  address: z.string().trim().max(300).optional().nullable(),
  latitude: z.number().min(-90).max(90).optional().nullable(),
  longitude: z.number().min(-180).max(180).optional().nullable(),
  locationNote: z.string().trim().max(240).optional().nullable(),
  feeCategoryCode: z.string().trim().max(48).optional().nullable(),
  isActive: z.boolean().default(true),
});

export const reorderRouteStopsSchema = z.object({
  stops: z
    .array(
      z.object({
        stopId: z.string().uuid(),
        stopOrder: z.number().int().min(1).max(100),
        pickupTime: z.string().regex(/^\d{2}:\d{2}$/).optional().nullable(),
        dropTime: z.string().regex(/^\d{2}:\d{2}$/).optional().nullable(),
        waitingMinutes: z.number().int().min(0).max(60).default(2),
      }),
    )
    .min(1),
  publish: z.boolean().default(false),
  diversionNote: z.string().trim().max(400).optional().nullable(),
});

export const createTransportRouteExtendedSchema = z.object({
  branchId: z.string().uuid().optional().nullable(),
  vehicleId: z.string().uuid(),
  code: z.string().trim().min(1).max(32),
  name: z.string().trim().min(2).max(120),
  routeType: z.enum(transportRouteTypes).default("BOTH"),
  academicSessionId: z.string().uuid().optional().nullable(),
  startLocation: z.string().trim().max(160).optional().nullable(),
  destinationLocation: z.string().trim().max(160).optional().nullable(),
  estimatedDistanceKm: z.number().min(0).max(2000).optional().nullable(),
  estimatedDurationMin: z.number().int().min(1).max(1440).optional().nullable(),
  departureTime: z.string().regex(/^\d{2}:\d{2}$/).optional().nullable(),
  expectedArrivalTime: z.string().regex(/^\d{2}:\d{2}$/).optional().nullable(),
  assignedDriverEmployeeId: z.string().uuid().optional().nullable(),
  assignedConductorEmployeeId: z.string().uuid().optional().nullable(),
  routeCapacity: z.number().int().min(1).max(150).optional().nullable(),
  feeCategoryCode: z.string().trim().max(48).optional().nullable(),
  serviceDays: z.array(z.number().int().min(1).max(7)).min(1),
  effectiveFrom: z.string().date(),
  effectiveUntil: z.string().date().optional().nullable(),
  publishStatus: z.enum(["DRAFT", "PUBLISHED", "ARCHIVED"]).default("PUBLISHED"),
  duplicateFromRouteId: z.string().uuid().optional().nullable(),
  stops: reorderRouteStopsSchema.shape.stops.optional(),
});

export const allocationLifecycleActionSchema = z.object({
  action: z.enum(["SUSPEND", "RESUME", "TRANSFER", "CANCEL", "UPDATE"]),
  routeId: z.string().uuid().optional(),
  pickupRouteStopId: z.string().uuid().optional().nullable(),
  dropRouteStopId: z.string().uuid().optional().nullable(),
  serviceMode: z.enum(["PICKUP", "DROP", "BOTH"]).optional(),
  feeCategoryCode: z.string().trim().max(48).optional().nullable(),
  pickupInstructions: z.string().trim().max(400).optional().nullable(),
  suspendedFrom: z.string().date().optional().nullable(),
  suspendedUntil: z.string().date().optional().nullable(),
  effectiveUntil: z.string().date().optional().nullable(),
  reason: z.string().trim().max(400).optional().nullable(),
});

export const preTripChecklistItemSchema = z.object({
  code: z.string().trim().min(1).max(48),
  label: z.string().trim().min(2).max(160),
  mandatory: z.boolean().default(true),
  status: z.enum(["PASS", "FAIL", "NA"]),
  remarks: z.string().trim().max(300).optional().nullable(),
});

export const submitPreTripChecklistSchema = z.object({
  tripId: z.string().uuid(),
  items: z.array(preTripChecklistItemSchema).min(1),
  mode: z.enum(["DRAFT", "SUBMIT", "CLEAR", "FLAG_ISSUE"]).default("SUBMIT"),
  photoFileAssetId: z.string().uuid().optional().nullable(),
  clearanceRemarks: z.string().trim().max(500).optional().nullable(),
  idempotencyKey: z.string().trim().min(8).max(128),
});

export const createTransportTripExtendedSchema = z.object({
  branchId: z.string().uuid().optional().nullable(),
  academicSessionId: z.string().uuid().optional().nullable(),
  tripCategory: z.enum(transportTripCategories).default("MORNING_PICKUP"),
  routeId: z.string().uuid(),
  vehicleId: z.string().uuid().optional(),
  driverEmployeeId: z.string().uuid().optional().nullable(),
  attendantEmployeeId: z.string().uuid().optional().nullable(),
  tripDate: z.string().date(),
  direction: z.enum(["PICKUP", "DROP"]),
  scheduledDepartAt: z.string().datetime(),
  expectedCompleteAt: z.string().datetime().optional().nullable(),
  instructions: z.string().trim().max(500).optional().nullable(),
  schoolEventId: z.string().uuid().optional().nullable(),
  initialStatus: z.enum(["DRAFT", "SCHEDULED", "AWAITING_READINESS"]).default("SCHEDULED"),
  idempotencyKey: z.string().trim().min(8).max(128),
});

export const recordExtendedPassengerEventSchema = z.object({
  studentId: z.string().uuid(),
  stopId: z.string().uuid(),
  eventType: z.enum(extendedPassengerEventTypes),
  sourceMethod: z.enum(["MANUAL", "QR", "RFID", "BIOMETRIC"]).default("MANUAL"),
  reason: z.string().trim().max(300).optional().nullable(),
  recipientName: z.string().trim().max(120).optional().nullable(),
  recipientRelation: z.string().trim().max(60).optional().nullable(),
  verificationMethod: z.enum(["GUARDIAN_ID", "OTP", "DOORSTEP_AUTH", "SCHOOL_OFFICE"]).optional().nullable(),
  handoverFileAssetId: z.string().uuid().optional().nullable(),
  idempotencyKey: z.string().trim().min(8).max(128),
});

export const reportTripDelaySchema = z.object({
  delayMinutes: z.number().int().min(1).max(360),
  reason: z.enum(transportDelayReasons),
  note: z.string().trim().max(240).optional().nullable(),
  notifyParents: z.boolean().default(true),
  idempotencyKey: z.string().trim().min(8).max(128),
});

export const reconcileTripCompleteSchema = z.object({
  finalClearanceConfirmed: z.literal(true),
  remarks: z.string().trim().max(400).optional().nullable(),
  overrideUnresolvedReasons: z.array(z.string().uuid()).optional(),
  idempotencyKey: z.string().trim().min(8).max(128),
});

export const createFuelLogSchema = z.object({
  branchId: z.string().uuid().optional().nullable(),
  vehicleId: z.string().uuid(),
  driverEmployeeId: z.string().uuid().optional().nullable(),
  fuelType: z.enum(["DIESEL", "PETROL", "CNG", "ELECTRIC", "OTHER"]).default("DIESEL"),
  fuelDate: z.string().datetime(),
  fuelStation: z.string().trim().min(2).max(160),
  quantityLitres: z.number().positive().max(2000),
  pricePerUnit: z.number().positive().max(5000),
  previousOdometerKm: z.number().int().min(0).max(5_000_000).optional().nullable(),
  currentOdometerKm: z.number().int().min(0).max(5_000_000).optional().nullable(),
  isFullTank: z.boolean().default(true),
  isPartialRefuel: z.boolean().default(false),
  odometerCorrected: z.boolean().default(false),
  paymentMethod: z.string().trim().max(32).optional().nullable(),
  receiptFileAssetId: z.string().uuid().optional().nullable(),
  remarks: z.string().trim().max(400).optional().nullable(),
  idempotencyKey: z.string().trim().min(8).max(128),
});

export const createMaintenanceRecordSchema = z.object({
  branchId: z.string().uuid().optional().nullable(),
  vehicleId: z.string().uuid(),
  category: z.enum(transportMaintenanceCategories),
  reportedIssue: z.string().trim().min(3).max(500),
  maintenanceDate: z.string().date(),
  odometerKm: z.number().int().min(0).max(5_000_000).optional().nullable(),
  serviceProvider: z.string().trim().max(160).optional().nullable(),
  expectedCostMinor: z.number().int().min(0).max(100_000_000).optional().nullable(),
  scheduledServiceDate: z.string().date().optional().nullable(),
  nextServiceDate: z.string().date().optional().nullable(),
  nextServiceOdometerKm: z.number().int().min(0).max(5_000_000).optional().nullable(),
  responsibleEmployeeId: z.string().uuid().optional().nullable(),
  markVehicleUnavailable: z.boolean().default(false),
  remarks: z.string().trim().max(500).optional().nullable(),
  idempotencyKey: z.string().trim().min(8).max(128),
});

export const updateMaintenanceLifecycleSchema = z.object({
  action: z.enum(["START", "COMPLETE_WORK", "UPLOAD_INVOICE", "CLEAR_AND_RESTORE", "CANCEL"]),
  actualCostMinor: z.number().int().min(0).max(100_000_000).optional().nullable(),
  invoiceFileAssetId: z.string().uuid().optional().nullable(),
  nextServiceDate: z.string().date().optional().nullable(),
  nextServiceOdometerKm: z.number().int().min(0).max(5_000_000).optional().nullable(),
  restoreVehicleStatus: z.enum(["AVAILABLE", "ASSIGNED"]).optional(),
  remarks: z.string().trim().max(500).optional().nullable(),
});

export const createTransportExpenseSchema = z.object({
  branchId: z.string().uuid().optional().nullable(),
  category: z.enum(transportExpenseCategories),
  vehicleId: z.string().uuid().optional().nullable(),
  routeId: z.string().uuid().optional().nullable(),
  expenseDate: z.string().date(),
  vendorName: z.string().trim().min(2).max(160),
  amountMinor: z.number().int().positive().max(100_000_000),
  paymentReference: z.string().trim().max(100).optional().nullable(),
  invoiceNumber: z.string().trim().max(80).optional().nullable(),
  receiptFileAssetId: z.string().uuid().optional().nullable(),
  description: z.string().trim().min(3).max(500),
  forwardToFinance: z.boolean().default(true),
  idempotencyKey: z.string().trim().min(8).max(128),
});

export const createAssignmentChangeSchema = z.object({
  branchId: z.string().uuid().optional().nullable(),
  tripId: z.string().uuid().optional().nullable(),
  routeId: z.string().uuid().optional().nullable(),
  changeType: z.enum(["REPLACEMENT_VEHICLE", "SUBSTITUTE_DRIVER", "SUBSTITUTE_CONDUCTOR"]),
  reasonCode: z.enum(["BREAKDOWN", "MAINTENANCE", "UNAVAILABLE", "DOCUMENT_ISSUE", "LEAVE", "ROUTE_REASSIGNMENT", "OTHER"]),
  originalVehicleId: z.string().uuid().optional().nullable(),
  replacementVehicleId: z.string().uuid().optional().nullable(),
  originalEmployeeId: z.string().uuid().optional().nullable(),
  replacementEmployeeId: z.string().uuid().optional().nullable(),
  effectiveDate: z.string().date(),
  endDate: z.string().date().optional().nullable(),
  remarks: z.string().trim().max(400).optional().nullable(),
  idempotencyKey: z.string().trim().min(8).max(128),
});

export const createEmergencyAlertSchema = z.object({
  branchId: z.string().uuid().optional().nullable(),
  tripId: z.string().uuid().optional().nullable(),
  vehicleId: z.string().uuid().optional().nullable(),
  routeId: z.string().uuid().optional().nullable(),
  category: z.enum(transportEmergencyCategories),
  severity: z.enum(["HIGH", "CRITICAL"]).default("CRITICAL"),
  title: z.string().trim().min(3).max(160),
  description: z.string().trim().min(5).max(600),
  lastConfirmedLatitude: z.number().min(-90).max(90).optional().nullable(),
  lastConfirmedLongitude: z.number().min(-180).max(180).optional().nullable(),
  affectedPassengerCount: z.number().int().min(0).max(150).optional().nullable(),
  assignedEmployeeId: z.string().uuid().optional().nullable(),
  idempotencyKey: z.string().trim().min(8).max(128),
});

export const updateEmergencyAlertSchema = z.object({
  action: z.enum(["ACKNOWLEDGE", "DISPATCH_ASSISTANCE", "ADD_UPDATE", "RESOLVE"]),
  note: z.string().trim().min(2).max(500),
  assignedEmployeeId: z.string().uuid().optional().nullable(),
});

export const createIncidentReportSchema = z.object({
  branchId: z.string().uuid().optional().nullable(),
  category: z.enum(transportIncidentCategories),
  occurredAt: z.string().datetime(),
  vehicleId: z.string().uuid().optional().nullable(),
  driverEmployeeId: z.string().uuid().optional().nullable(),
  conductorEmployeeId: z.string().uuid().optional().nullable(),
  routeId: z.string().uuid().optional().nullable(),
  tripId: z.string().uuid().optional().nullable(),
  locationText: z.string().trim().min(3).max(240),
  description: z.string().trim().min(5).max(1000),
  affectedSummary: z.string().trim().max(400).optional().nullable(),
  immediateActions: z.string().trim().max(600).optional().nullable(),
  attachmentFileAssetId: z.string().uuid().optional().nullable(),
  followUpDate: z.string().date().optional().nullable(),
  idempotencyKey: z.string().trim().min(8).max(128),
});

export const updateIncidentReportSchema = z.object({
  status: z.enum(transportIncidentStatuses),
  investigatingEmployeeId: z.string().uuid().optional().nullable(),
  followUpDate: z.string().date().optional().nullable(),
  resolutionNotes: z.string().trim().max(600).optional().nullable(),
  note: z.string().trim().max(400).optional().nullable(),
});

export const createTransportComplaintSchema = z.object({
  branchId: z.string().uuid().optional().nullable(),
  category: z.enum(transportComplaintCategories),
  priority: z.enum(["LOW", "NORMAL", "HIGH", "URGENT"]).default("NORMAL"),
  studentId: z.string().uuid().optional().nullable(),
  vehicleId: z.string().uuid().optional().nullable(),
  routeId: z.string().uuid().optional().nullable(),
  title: z.string().trim().min(3).max(160),
  description: z.string().trim().min(5).max(800),
  supportingFileAssetId: z.string().uuid().optional().nullable(),
  responseDeadline: z.string().datetime().optional().nullable(),
  idempotencyKey: z.string().trim().min(8).max(128),
});

export const updateTransportComplaintSchema = z.object({
  status: z.enum(["OPEN", "IN_REVIEW", "ESCALATED", "RESOLVED", "CLOSED"]),
  assignedEmployeeId: z.string().uuid().optional().nullable(),
  resolutionRemarks: z.string().trim().max(500).optional().nullable(),
  parentFeedback: z.string().trim().max(400).optional().nullable(),
});

export const createTransportRequestSchema = z.object({
  branchId: z.string().uuid().optional().nullable(),
  category: z.enum(transportRequestCategories),
  studentId: z.string().uuid(),
  existingAllocationId: z.string().uuid().optional().nullable(),
  requestedRouteId: z.string().uuid().optional().nullable(),
  requestedPickupStopId: z.string().uuid().optional().nullable(),
  requestedDropStopId: z.string().uuid().optional().nullable(),
  effectiveDate: z.string().date().optional().nullable(),
  reason: z.string().trim().min(3).max(500),
  feeImpactMinor: z.number().int().min(-1_000_000).max(1_000_000).optional().nullable(),
  supportingFileAssetId: z.string().uuid().optional().nullable(),
  idempotencyKey: z.string().trim().min(8).max(128),
});

export const reviewTransportRequestSchema = z.object({
  decision: z.enum(["UNDER_REVIEW", "FORWARD", "APPROVE", "REJECT", "APPLY"]),
  decisionNotes: z.string().trim().min(2).max(500),
  assignedEmployeeId: z.string().uuid().optional().nullable(),
  applyAllocationNow: z.boolean().default(false),
});

export const upsertTransportEmployeeVerificationSchema = z.object({
  branchId: z.string().uuid().optional().nullable(),
  employeeId: z.string().uuid(),
  staffRole: z.enum(["DRIVER", "CONDUCTOR"]),
  licenceNumber: z.string().trim().max(64).optional().nullable(),
  licenceCategory: z.string().trim().max(40).optional().nullable(),
  licenceExpiresAt: z.string().date().optional().nullable(),
  identityVerificationStatus: z.enum(["PENDING", "VERIFIED", "EXPIRED", "REJECTED"]).default("PENDING"),
  schoolVerificationStatus: z.enum(["PENDING", "VERIFIED", "REJECTED"]).default("PENDING"),
  medicalFitnessStatus: z.enum(["FIT", "PENDING", "EXPIRED", "UNAVAILABLE"]).default("PENDING"),
  medicalExpiresAt: z.string().date().optional().nullable(),
  trainingCompleted: z.boolean().default(false),
  trainingCompletedAt: z.string().date().optional().nullable(),
  dutyScheduleLabel: z.string().trim().max(120).optional().nullable(),
  operationalNotes: z.string().trim().max(400).optional().nullable(),
  documentFileAssetId: z.string().uuid().optional().nullable(),
  verifyNow: z.boolean().default(false),
});

export const sendTransportCommunicationSchema = z.object({
  branchId: z.string().uuid().optional().nullable(),
  recipientGroup: z.enum([
    "DRIVERS",
    "CONDUCTORS",
    "ASSIGNED_PARENTS",
    "ROUTE",
    "VEHICLE",
    "ADMINISTRATION",
    "TRANSPORT_STAFF",
  ]),
  routeId: z.string().uuid().optional().nullable(),
  vehicleId: z.string().uuid().optional().nullable(),
  templateCode: z.enum([
    "BUS_ARRIVING_SOON",
    "STUDENT_BOARDED",
    "ARRIVED_AT_SCHOOL",
    "DROP_CONFIRMATION",
    "BUS_DELAY",
    "ROUTE_CHANGE",
    "STOP_CHANGE",
    "DRIVER_REPLACEMENT",
    "VEHICLE_REPLACEMENT",
    "SCHEDULE_UPDATE",
    "TRANSPORT_SUSPENSION",
    "REQUEST_UPDATE",
    "MAINTENANCE_NOTICE",
    "IMPORTANT_ANNOUNCEMENT",
  ]),
  channels: z.array(z.enum(["IN_APP", "PUSH", "WHATSAPP", "SMS", "EMAIL"])).min(1),
  subject: z.string().trim().min(2).max(160),
  messageBody: z.string().trim().min(3).max(1200),
  scheduledAt: z.string().datetime().optional().nullable(),
  idempotencyKey: z.string().trim().min(8).max(128),
});

export interface FuelCalculationResult {
  totalAmountMinor: number;
  distanceKm: number | null;
  fuelEfficiencyKmPerLitre: number | null;
  costPerKmMinor: number | null;
  calculationStatus:
    | "COMPUTED"
    | "PARTIAL_REFUEL_DEFERRED"
    | "MISSING_ODOMETER"
    | "ZERO_OR_NEGATIVE_DISTANCE";
  anomalyFlag: boolean;
  anomalyReason: string | null;
}

export function calculateFuelLogMetrics(input: {
  quantityLitres: number;
  pricePerUnit: number;
  previousOdometerKm?: number | null;
  currentOdometerKm?: number | null;
  isFullTank: boolean;
  isPartialRefuel: boolean;
  odometerCorrected?: boolean;
}): FuelCalculationResult {
  const totalAmountMinor = Math.round(input.quantityLitres * input.pricePerUnit * 100);
  const hasPrev = typeof input.previousOdometerKm === "number";
  const hasCurr = typeof input.currentOdometerKm === "number";

  if (!hasPrev || !hasCurr) {
    return {
      totalAmountMinor,
      distanceKm: null,
      fuelEfficiencyKmPerLitre: null,
      costPerKmMinor: null,
      calculationStatus: "MISSING_ODOMETER",
      anomalyFlag: false,
      anomalyReason: null,
    };
  }

  const distanceKm = (input.currentOdometerKm as number) - (input.previousOdometerKm as number);
  if (!input.isFullTank || input.isPartialRefuel) {
    return {
      totalAmountMinor,
      distanceKm: distanceKm > 0 ? distanceKm : null,
      fuelEfficiencyKmPerLitre: null,
      costPerKmMinor: null,
      calculationStatus: "PARTIAL_REFUEL_DEFERRED",
      anomalyFlag: false,
      anomalyReason: null,
    };
  }

  if (distanceKm <= 0 && !input.odometerCorrected) {
    return {
      totalAmountMinor,
      distanceKm: null,
      fuelEfficiencyKmPerLitre: null,
      costPerKmMinor: null,
      calculationStatus: "ZERO_OR_NEGATIVE_DISTANCE",
      anomalyFlag: true,
      anomalyReason: "Odometer delta is zero or negative without explicit odometer correction",
    };
  }

  if (distanceKm <= 0) {
    return {
      totalAmountMinor,
      distanceKm: 0,
      fuelEfficiencyKmPerLitre: null,
      costPerKmMinor: null,
      calculationStatus: "ZERO_OR_NEGATIVE_DISTANCE",
      anomalyFlag: false,
      anomalyReason: null,
    };
  }

  const fuelEfficiencyKmPerLitre = Number((distanceKm / input.quantityLitres).toFixed(2));
  const costPerKmMinor = Math.round(totalAmountMinor / distanceKm);
  const unusual = fuelEfficiencyKmPerLitre < 1.5 || fuelEfficiencyKmPerLitre > 40;

  return {
    totalAmountMinor,
    distanceKm,
    fuelEfficiencyKmPerLitre,
    costPerKmMinor,
    calculationStatus: "COMPUTED",
    anomalyFlag: unusual,
    anomalyReason: unusual
      ? `Computed efficiency (${fuelEfficiencyKmPerLitre} km/L) falls outside expected heavy/light fleet bounds`
      : null,
  };
}

export type DocumentExpiryBucket =
  | "EXPIRED"
  | "REMINDER_1D"
  | "REMINDER_7D"
  | "REMINDER_15D"
  | "REMINDER_30D"
  | "VALID"
  | "NO_EXPIRY";

export function classifyDocumentExpiryBucket(
  expiresAt: Date | string | null | undefined,
  referenceDate: Date = new Date(),
  reminderDays: readonly number[] = [30, 15, 7, 1],
): { bucket: DocumentExpiryBucket; daysRemaining: number | null; urgencyRank: number } {
  if (!expiresAt) {
    return { bucket: "NO_EXPIRY", daysRemaining: null, urgencyRank: 6 };
  }
  const exp = typeof expiresAt === "string" ? new Date(expiresAt) : expiresAt;
  const refDay = Date.UTC(referenceDate.getUTCFullYear(), referenceDate.getUTCMonth(), referenceDate.getUTCDate());
  const expDay = Date.UTC(exp.getUTCFullYear(), exp.getUTCMonth(), exp.getUTCDate());
  const daysRemaining = Math.floor((expDay - refDay) / (24 * 60 * 60 * 1000));

  if (daysRemaining < 0) return { bucket: "EXPIRED", daysRemaining, urgencyRank: 0 };
  const sortedThresholds = [...reminderDays].sort((a, b) => a - b);
  if (daysRemaining <= 1 && sortedThresholds.includes(1)) {
    return { bucket: "REMINDER_1D", daysRemaining, urgencyRank: 1 };
  }
  if (daysRemaining <= 7 && sortedThresholds.some((d) => d <= 7)) {
    return { bucket: "REMINDER_7D", daysRemaining, urgencyRank: 2 };
  }
  if (daysRemaining <= 15 && sortedThresholds.some((d) => d <= 15)) {
    return { bucket: "REMINDER_15D", daysRemaining, urgencyRank: 3 };
  }
  if (daysRemaining <= 30 && sortedThresholds.some((d) => d <= 30)) {
    return { bucket: "REMINDER_30D", daysRemaining, urgencyRank: 4 };
  }
  return { bucket: "VALID", daysRemaining, urgencyRank: 5 };
}

export function validateMaintenanceLifecycleTransition(
  currentStatus: string,
  action: "START" | "COMPLETE_WORK" | "UPLOAD_INVOICE" | "CLEAR_AND_RESTORE" | "CANCEL",
): { allowed: boolean; nextStatus: string; restoresVehicle: boolean; reason?: string } {
  if (action === "CANCEL") {
    if (currentStatus === "CLEARED") {
      return { allowed: false, nextStatus: currentStatus, restoresVehicle: false, reason: "Cleared maintenance cannot be cancelled" };
    }
    return { allowed: true, nextStatus: "CANCELLED", restoresVehicle: false };
  }
  if (action === "START") {
    return { allowed: true, nextStatus: "IN_PROGRESS", restoresVehicle: false };
  }
  if (action === "COMPLETE_WORK") {
    return { allowed: true, nextStatus: "WORK_COMPLETED", restoresVehicle: false };
  }
  if (action === "UPLOAD_INVOICE") {
    // Uploading an invoice NEVER restores a vehicle to active service automatically.
    return {
      allowed: true,
      nextStatus: currentStatus === "CLEARED" ? "CLEARED" : currentStatus,
      restoresVehicle: false,
    };
  }
  // CLEAR_AND_RESTORE
  if (currentStatus !== "WORK_COMPLETED" && currentStatus !== "IN_PROGRESS") {
    return {
      allowed: false,
      nextStatus: currentStatus,
      restoresVehicle: false,
      reason: "Maintenance work must be logged as completed before authorized vehicle clearance",
    };
  }
  return { allowed: true, nextStatus: "CLEARED", restoresVehicle: true };
}

export function validateRouteStopTimetable(
  stops: Array<{ stopId: string; stopOrder: number; pickupTime?: string | null; dropTime?: string | null }>,
): { valid: boolean; errors: string[] } {
  const errors: string[] = [];
  const seenStops = new Set<string>();
  const sorted = [...stops].sort((a, b) => a.stopOrder - b.stopOrder);

  sorted.forEach((s, index) => {
    if (s.stopOrder !== index + 1) {
      errors.push(`Stop sequence must be contiguous 1..${sorted.length}; found ${s.stopOrder}`);
    }
    if (seenStops.has(s.stopId)) {
      errors.push(`Duplicate stop ${s.stopId} in route sequence`);
    }
    seenStops.add(s.stopId);
    if (index > 0) {
      const prev = sorted[index - 1]!;
      if (prev.pickupTime && s.pickupTime && s.pickupTime < prev.pickupTime) {
        errors.push(`Pickup time ${s.pickupTime} at stop ${s.stopOrder} cannot be earlier than ${prev.pickupTime}`);
      }
      if (prev.dropTime && s.dropTime && s.dropTime < prev.dropTime) {
        errors.push(`Drop time ${s.dropTime} at stop ${s.stopOrder} cannot be earlier than ${prev.dropTime}`);
      }
    }
  });

  return { valid: errors.length === 0, errors };
}

export function evaluatePreTripChecklistReadiness(
  items: Array<{ code: string; mandatory: boolean; status: "PASS" | "FAIL" | "NA" }>,
): { mandatoryPassed: boolean; failedMandatoryCodes: string[]; canClear: boolean } {
  const failedMandatoryCodes = items
    .filter((item) => item.mandatory && item.status !== "PASS")
    .map((item) => item.code);
  const mandatoryPassed = failedMandatoryCodes.length === 0;
  return {
    mandatoryPassed,
    failedMandatoryCodes,
    canClear: mandatoryPassed,
  };
}

export const extendedTripTransitions: Record<ExtendedTransportTripStatus, ExtendedTransportTripStatus[]> = {
  DRAFT: ["SCHEDULED", "AWAITING_READINESS", "CANCELLED"],
  SCHEDULED: ["AWAITING_READINESS", "READY", "DELAYED", "CANCELLED"],
  AWAITING_READINESS: ["READY", "DELAYED", "ASSISTANCE_REQUIRED", "CANCELLED"],
  READY: ["IN_PROGRESS", "DELAYED", "CANCELLED"],
  IN_PROGRESS: ["DELAYED", "TEMPORARILY_STOPPED", "ASSISTANCE_REQUIRED", "COMPLETED", "CANCELLED"],
  DELAYED: ["READY", "IN_PROGRESS", "TEMPORARILY_STOPPED", "ASSISTANCE_REQUIRED", "COMPLETED", "CANCELLED"],
  TEMPORARILY_STOPPED: ["IN_PROGRESS", "DELAYED", "ASSISTANCE_REQUIRED", "CANCELLED"],
  ASSISTANCE_REQUIRED: ["IN_PROGRESS", "DELAYED", "CANCELLED"],
  COMPLETED: [],
  CANCELLED: [],
};

export function canTransitionExtendedTripStatus(
  from: ExtendedTransportTripStatus,
  to: ExtendedTransportTripStatus,
): boolean {
  if (from === to) return true;
  return (extendedTripTransitions[from] ?? []).includes(to);
}

export interface IndividualReconciliationItem {
  studentId: string;
  studentName?: string;
  latestEventType: string | null;
  status:
    | "RECONCILED"
    | "ONBOARD_UNSETTLED"
    | "AWAITING_HANDOVER"
    | "GUARDIAN_UNAVAILABLE_PENDING"
    | "MISSING_ATTENDANCE"
    | "EXCEPTION_OPEN";
  blockingReason: string | null;
}

export function reconcileFullTripPassengers(
  direction: "PICKUP" | "DROP",
  expectedStudents: Array<{ studentId: string; studentName?: string }>,
  events: Array<{ studentId: string; eventType: string; occurredAt: Date | string; reason?: string | null }>,
  checklistCleared: boolean,
): {
  canCloseTrip: boolean;
  checklistCleared: boolean;
  totalExpected: number;
  reconciledCount: number;
  unresolvedCount: number;
  items: IndividualReconciliationItem[];
} {
  const byStudent = new Map<string, Array<{ eventType: string; at: number }>>();
  for (const ev of events) {
    const arr = byStudent.get(ev.studentId) ?? [];
    arr.push({
      eventType: ev.eventType,
      at: typeof ev.occurredAt === "string" ? Date.parse(ev.occurredAt) : ev.occurredAt.getTime(),
    });
    byStudent.set(ev.studentId, arr);
  }

  const items: IndividualReconciliationItem[] = expectedStudents.map((stu) => {
    const stuEvents = (byStudent.get(stu.studentId) ?? []).sort((a, b) => b.at - a.at);
    const latest = stuEvents[0]?.eventType ?? null;

    if (!latest) {
      return {
        studentId: stu.studentId,
        studentName: stu.studentName,
        latestEventType: null,
        status: "MISSING_ATTENDANCE",
        blockingReason: "No transport attendance or non-travelling record recorded for student",
      };
    }

    if (latest === "NOT_TRAVELLING" || latest === "PICKUP_ABSENT") {
      return { studentId: stu.studentId, studentName: stu.studentName, latestEventType: latest, status: "RECONCILED", blockingReason: null };
    }

    if (direction === "PICKUP") {
      if (latest === "ARRIVED_AT_SCHOOL" || latest === "DROPPED") {
        return { studentId: stu.studentId, studentName: stu.studentName, latestEventType: latest, status: "RECONCILED", blockingReason: null };
      }
      if (latest === "BOARDED" || latest === "PICKUP_CHANGED") {
        return {
          studentId: stu.studentId,
          studentName: stu.studentName,
          latestEventType: latest,
          status: "ONBOARD_UNSETTLED",
          blockingReason: "Student boarded on pickup route but school disembarkation not confirmed",
        };
      }
    } else {
      if (latest === "HANDED_OVER" || latest === "DROPPED" || latest === "RETURNED_TO_SCHOOL") {
        return { studentId: stu.studentId, studentName: stu.studentName, latestEventType: latest, status: "RECONCILED", blockingReason: null };
      }
      if (latest === "GUARDIAN_UNAVAILABLE") {
        return {
          studentId: stu.studentId,
          studentName: stu.studentName,
          latestEventType: latest,
          status: "GUARDIAN_UNAVAILABLE_PENDING",
          blockingReason: "Guardian unavailable — must confirm return to school or authorized handover",
        };
      }
      if (latest === "SCHOOL_BOARDED" || latest === "BOARDED" || latest === "AWAITING_HANDOVER") {
        return {
          studentId: stu.studentId,
          studentName: stu.studentName,
          latestEventType: latest,
          status: "AWAITING_HANDOVER",
          blockingReason: "Student still onboard / awaiting guardian handover verification",
        };
      }
    }

    return {
      studentId: stu.studentId,
      studentName: stu.studentName,
      latestEventType: latest,
      status: "EXCEPTION_OPEN",
      blockingReason: "Student exception requires formal transport reconciliation",
    };
  });

  const unresolvedCount = items.filter((item) => item.status !== "RECONCILED").length;
  const reconciledCount = items.length - unresolvedCount;

  return {
    canCloseTrip: checklistCleared && unresolvedCount === 0,
    checklistCleared,
    totalExpected: items.length,
    reconciledCount,
    unresolvedCount,
    items,
  };
}

export type TelemetryFreshnessState =
  | "LIVE"
  | "RECENTLY_UPDATED"
  | "DELAYED_UPDATE"
  | "GPS_OFFLINE"
  | "TRIP_COMPLETED"
  | "LOCATION_UNAVAILABLE";

export function classifyTelemetryFreshness(
  recordedAt: Date | string | null | undefined,
  expiresAt: Date | string | null | undefined,
  tripStatus?: string | null,
  now: Date = new Date(),
): { state: TelemetryFreshnessState; ageSeconds: number | null } {
  if (tripStatus === "COMPLETED") {
    return { state: "TRIP_COMPLETED", ageSeconds: null };
  }
  if (!recordedAt) {
    return { state: "LOCATION_UNAVAILABLE", ageSeconds: null };
  }
  const rec = typeof recordedAt === "string" ? new Date(recordedAt) : recordedAt;
  const exp = expiresAt ? (typeof expiresAt === "string" ? new Date(expiresAt) : expiresAt) : null;
  const ageSeconds = Math.max(0, Math.floor((now.getTime() - rec.getTime()) / 1000));

  if (exp && now.getTime() > exp.getTime()) {
    return { state: "GPS_OFFLINE", ageSeconds };
  }
  if (ageSeconds <= 90) return { state: "LIVE", ageSeconds };
  if (ageSeconds <= 300) return { state: "RECENTLY_UPDATED", ageSeconds };
  if (ageSeconds <= 1800) return { state: "DELAYED_UPDATE", ageSeconds };
  return { state: "GPS_OFFLINE", ageSeconds };
}

export function shouldDeduplicateNotification(
  lastSentAt: Date | string | null | undefined,
  windowMinutes: number = 15,
  now: Date = new Date(),
): boolean {
  if (!lastSentAt) return false;
  const prev = typeof lastSentAt === "string" ? new Date(lastSentAt) : lastSentAt;
  return now.getTime() - prev.getTime() < windowMinutes * 60 * 1000;
}

export function sanitizeLockScreenNotification(payload: {
  title: string;
  body: string;
  category: string;
}): { title: string; body: string } {
  // Never leak student names, admission numbers, exact GPS coordinates, or home stop addresses on lock screen
  const redactedBody = payload.body
    .replace(/\b\d{1,2}\.\d{4,},\s*-?\d{1,3}\.\d{4,}\b/g, "[location restricted]")
    .replace(/(student|admission\s*#?)\s*:?\s*[A-Z0-9-]+/gi, "assigned transport update");
  return {
    title: payload.title.slice(0, 80),
    body: redactedBody.slice(0, 140),
  };
}
