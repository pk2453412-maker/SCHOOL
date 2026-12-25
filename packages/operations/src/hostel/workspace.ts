import { z } from "zod";

export const hostelRecordKinds = [
  "CHECK_IN",
  "TRANSFER",
  "CHECKOUT",
  "VISITOR",
  "MENU",
  "MEAL",
  "MESS_ENROLLMENT",
  "INSPECTION",
  "HOUSEKEEPING",
  "MAINTENANCE",
  "INVENTORY",
  "COMPLAINT",
  "DISCIPLINE",
  "WELFARE",
  "MEDICAL",
  "EMERGENCY",
  "DUTY",
  "HANDOVER",
  "ACTIVITY",
  "NOTICE",
  "EXCEPTION",
  "FEE_QUERY",
] as const;
export type HostelRecordKind = (typeof hostelRecordKinds)[number];
export const hostelRecordPermissions: Record<HostelRecordKind, string> = {
  CHECK_IN: "hostel.manage_residents",
  TRANSFER: "hostel.assign_beds",
  CHECKOUT: "hostel.manage_residents",
  VISITOR: "hostel.manage_residents",
  MENU: "hostel.manage_mess",
  MEAL: "hostel.manage_mess",
  MESS_ENROLLMENT: "hostel.manage_mess",
  INSPECTION: "hostel.manage_operations",
  HOUSEKEEPING: "hostel.manage_operations",
  MAINTENANCE: "hostel.manage_operations",
  INVENTORY: "hostel.manage_inventory",
  COMPLAINT: "hostel.manage_complaints",
  DISCIPLINE: "hostel.manage_sensitive",
  WELFARE: "hostel.manage_sensitive",
  MEDICAL: "hostel.manage_sensitive",
  EMERGENCY: "hostel.manage_residents",
  DUTY: "hostel.manage_operations",
  HANDOVER: "hostel.manage_operations",
  ACTIVITY: "hostel.manage_operations",
  NOTICE: "hostel.communicate",
  EXCEPTION: "hostel.manage_residents",
  FEE_QUERY: "hostel.view_fees",
};
export const sensitiveHostelKinds: readonly HostelRecordKind[] = [
  "COMPLAINT",
  "DISCIPLINE",
  "WELFARE",
  "MEDICAL",
];
const uuid = z.string().uuid();
const note = z.string().trim().min(3).max(2000);
export const hostelRecordSchema = z
  .object({
    hostelId: uuid,
    kind: z.enum(hostelRecordKinds),
    title: z.string().trim().min(2).max(160),
    roomId: uuid.nullable().optional(),
    studentId: uuid.nullable().optional(),
    allocationId: uuid.nullable().optional(),
    assignedUserId: uuid.nullable().optional(),
    dueAt: z.string().datetime().nullable().optional(),
    priority: z.enum(["LOW", "NORMAL", "HIGH", "URGENT"]).default("NORMAL"),
    description: note,
    category: z.string().trim().max(80).default("GENERAL"),
    confidential: z.boolean().default(false),
    concernsAssignedWarden: z.boolean().default(false),
    checklist: z
      .array(z.object({ label: z.string().trim().min(2).max(160), checked: z.boolean() }).strict())
      .max(30)
      .default([]),
    attachments: z.array(uuid).max(10).default([]),
    data: z
      .object({
        date: z.string().date().optional(),
        meal: z
          .enum(["BREAKFAST", "MID_MORNING", "LUNCH", "EVENING_SNACK", "DINNER", "SPECIAL"])
          .optional(),
        count: z.number().int().min(0).max(5000).optional(),
        wastageKg: z.number().min(0).max(1000).optional(),
        servingTime: z.string().max(40).optional(),
        allergens: z.string().max(400).optional(),
        alternatives: z.string().max(400).optional(),
        menuCategory: z.string().max(60).optional(),
        mealPreference: z.string().max(80).optional(),
        contact: z.string().max(60).optional(),
        visitorCategory: z.string().max(40).optional(),
        meetingLocation: z.string().max(120).optional(),
        relationshipId: uuid.optional(),
        inventoryItemId: uuid.optional(),
        warehouseId: uuid.optional(),
        quantity: z.number().int().min(1).max(500).optional(),
        shift: z.enum(["MORNING", "EVENING", "NIGHT", "WEEKEND"]).optional(),
        audience: z.enum(["HOSTEL", "BUILDING", "FLOOR", "ROOM", "STAFF", "PARENTS"]).optional(),
        buildingId: uuid.optional(),
        floorId: uuid.optional(),
        participants: z.array(uuid).max(200).optional(),
        locationLabel: z.string().max(160).optional(),
        counselingReferral: z.boolean().optional(),
        healthStaffAck: z.boolean().optional(),
        parentNotified: z.boolean().optional(),
        estimatedCostMinor: z.number().int().min(0).max(100_000_000).optional(),
        actualCostMinor: z.number().int().min(0).max(100_000_000).optional(),
        openExceptionsCount: z.number().int().min(0).max(500).optional(),
        activeOutpassesCount: z.number().int().min(0).max(500).optional(),
        pendingComplaintsCount: z.number().int().min(0).max(500).optional(),
        scheduleStart: z.string().max(40).optional(),
        scheduleEnd: z.string().max(40).optional(),
        templateCode: z.string().max(64).optional(),
        channel: z.string().max(32).optional(),
      })
      .strict()
      .default({}),
    idempotencyKey: z.string().min(8).max(128),
  })
  .strict();
export const hostelRecordDecisionSchema = z
  .object({
    id: uuid,
    expectedVersion: z.number().int().min(1),
    action: z.enum([
      "ACKNOWLEDGE",
      "ASSIGN",
      "START",
      "WAIT_MATERIAL",
      "COMPLETE",
      "RESOLVE",
      "CLOSE",
      "REOPEN",
      "APPROVE",
      "REJECT",
      "PUBLISH",
      "CHECK_IN",
      "CHECK_OUT",
      "ESCALATE",
      "FOLLOW_UP",
      "CLEAR_ROOM",
    ]),
    remarks: note,
    assignedUserId: uuid.optional(),
    identityVerified: z.boolean().optional(),
    idempotencyKey: z.string().min(8).max(128),
  })
  .strict();

export function nextHostelRecordStatus(
  kind: HostelRecordKind,
  status: string,
  action: z.infer<typeof hostelRecordDecisionSchema>["action"],
): string {
  const transitions: Record<string, Record<string, string>> = {
    ACKNOWLEDGE: { SUBMITTED: "ACKNOWLEDGED" },
    ASSIGN: { SUBMITTED: "ASSIGNED", ACKNOWLEDGED: "ASSIGNED", ESCALATED: "ASSIGNED" },
    START: {
      SUBMITTED: "IN_PROGRESS",
      ASSIGNED: "IN_PROGRESS",
      ACKNOWLEDGED: "IN_PROGRESS",
      AWAITING_MATERIAL: "IN_PROGRESS",
      REOPENED: "IN_PROGRESS",
      APPROVED: "IN_PROGRESS",
    },
    WAIT_MATERIAL: {
      ASSIGNED: "AWAITING_MATERIAL",
      IN_PROGRESS: "AWAITING_MATERIAL",
    },
    COMPLETE: { IN_PROGRESS: "COMPLETED", ASSIGNED: "COMPLETED", ACKNOWLEDGED: "COMPLETED" },
    RESOLVE: {
      SUBMITTED: "RESOLVED",
      ACKNOWLEDGED: "RESOLVED",
      IN_PROGRESS: "RESOLVED",
      ESCALATED: "RESOLVED",
      REOPENED: "RESOLVED",
    },
    CLOSE: { RESOLVED: "CLOSED", COMPLETED: "CLOSED", CLEARED: "CLOSED" },
    REOPEN: { CLOSED: "REOPENED", RESOLVED: "REOPENED", COMPLETED: "REOPENED" },
    APPROVE: { SUBMITTED: "APPROVED" },
    REJECT: { SUBMITTED: "REJECTED" },
    PUBLISH: { APPROVED: "PUBLISHED" },
    CHECK_IN: { APPROVED: "CHECKED_IN" },
    CHECK_OUT: { CHECKED_IN: "CHECKED_OUT" },
    CLEAR_ROOM: { COMPLETED: "CLEARED" },
    ESCALATE: {
      SUBMITTED: "ESCALATED",
      ACKNOWLEDGED: "ESCALATED",
      IN_PROGRESS: "ESCALATED",
      REOPENED: "ESCALATED",
    },
  };
  if (action === "FOLLOW_UP" && !["CLOSED", "REJECTED"].includes(status)) return status;
  if (["CHECK_IN", "CHECK_OUT"].includes(action) && kind !== "VISITOR")
    throw new Error("Only visitor records support this action.");
  if (action === "PUBLISH" && !["MENU", "NOTICE", "ACTIVITY"].includes(kind))
    throw new Error("This record cannot be published.");
  if (action === "CLEAR_ROOM" && kind !== "MAINTENANCE")
    throw new Error("Room clearance requires a completed maintenance ticket.");
  if (action === "WAIT_MATERIAL" && kind !== "MAINTENANCE")
    throw new Error("Awaiting material status applies only to maintenance tickets.");
  if (kind === "EMERGENCY" && action === "COMPLETE")
    throw new Error("Emergency reports require an explicit resolution.");
  const next = transitions[action]?.[status];
  if (!next)
    throw new Error(
      `Cannot ${action.toLowerCase().replaceAll("_", " ")} a ${status.toLowerCase()} record.`,
    );
  return next;
}

export const hostelSessionSchema = z
  .object({
    hostelId: uuid,
    date: z.string().date(),
    session: z.enum(["MORNING", "AFTERNOON", "EVENING", "NIGHT", "STUDY", "SPECIAL"]),
    observations: z
      .array(
        z
          .object({
            allocationId: uuid,
            status: z.enum(["PRESENT", "ABSENT", "ON_LEAVE", "OUTPASS_ACTIVE", "UNKNOWN"]),
            expectedVersion: z.number().int().min(0),
            remarks: z.string().max(240).default(""),
          })
          .strict(),
      )
      .min(1)
      .max(200),
    idempotencyKey: z.string().min(8).max(128),
  })
  .strict()
  .refine(
    (v) => new Set(v.observations.map((r) => r.allocationId)).size === v.observations.length,
    "Duplicate resident in attendance batch.",
  );

export function hostelOccupancy(beds: { status: string }[]) {
  const counts = {
    total: beds.length,
    occupied: 0,
    available: 0,
    reserved: 0,
    unavailable: 0,
    inactive: 0,
    percentage: 0,
  };
  for (const bed of beds) {
    if (bed.status === "OCCUPIED") counts.occupied++;
    else if (bed.status === "AVAILABLE") counts.available++;
    else if (bed.status === "RESERVED") counts.reserved++;
    else if (bed.status === "INACTIVE" || bed.status === "OUT_OF_SERVICE") counts.inactive++;
    else counts.unavailable++;
  }
  counts.percentage = counts.total ? Math.round((counts.occupied / counts.total) * 100) : 0;
  return counts;
}

export const hostelOfflineKinds = [
  "INSPECTION",
  "HOUSEKEEPING",
  "MAINTENANCE",
  "MEAL",
  "HANDOVER",
] as const;
export function canQueueHostelDraft(kind: string) {
  return (hostelOfflineKinds as readonly string[]).includes(kind);
}
