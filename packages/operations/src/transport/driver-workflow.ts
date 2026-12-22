import { z } from "zod";

const id = z.string().uuid();
const note = z.string().trim().min(3).max(300);
const vendor = z.string().trim().min(2).max(160);
const odometer = z.number().int().min(0).max(10_000_000);
const check = z.enum(["PASS", "ISSUE", "PENDING"]);
const operationId = z.string().regex(/^[a-zA-Z0-9_-]{8,56}$/);
const stopped = z.literal(true);
const manifestPassenger = z.object({ studentId: id, stopId: id }).strict();

export const driverManifestSchema = z
  .object({
    vehicleId: id,
    stopIds: z.array(id),
    passengers: z.array(manifestPassenger),
  })
  .strict();

export type DriverManifest = z.infer<typeof driverManifestSchema>;

export const driverActionSchema = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("DUTY_ACK") }).strict(),
  z
    .object({
      kind: z.literal("PRECHECK"),
      stopped,
      odometer,
      vehicleId: id,
      vehicle: check,
      documents: check,
      equipment: check,
      fuel: check,
      note: note.optional(),
      operationId,
    })
    .strict(),
  z.object({ kind: z.literal("PRECHECK_APPROVED"), inspected: z.literal(true) }).strict(),
  z.object({ kind: z.literal("STOP_ARRIVED"), stopId: id, stopped }).strict(),
  z.object({ kind: z.literal("STOP_COMPLETED"), stopId: id, stopped }).strict(),
  z.object({ kind: z.literal("SCHOOL_ARRIVAL"), stopped }).strict(),
  z.object({ kind: z.literal("SCHOOL_RECEIVED"), studentId: id, stopped }).strict(),
  z.object({ kind: z.literal("CAMPUS_BOARDED"), studentId: id, stopped }).strict(),
  z.object({ kind: z.literal("CAMPUS_ABSENT"), studentId: id, stopped }).strict(),
  z
    .object({
      kind: z.literal("HANDOVER_APPROVED"),
      studentId: id,
      guardianRelationshipId: id,
      identityChecked: z.literal(true),
      operationId,
    })
    .strict(),
  z
    .object({
      kind: z.literal("HANDOVER"),
      studentId: id,
      stopped,
      identityMatched: z.literal(true),
    })
    .strict(),
  z
    .object({ kind: z.literal("HANDOVER_HOLD"), studentId: id, stopped, reason: note, operationId })
    .strict(),
  z
    .object({
      kind: z.literal("FINAL_CHECK"),
      stopped,
      odometer,
      emptyVehicleChecked: z.literal(true),
    })
    .strict(),
  z.object({ kind: z.literal("FINAL_APPROVED"), inspected: z.literal(true) }).strict(),
  z.object({ kind: z.literal("ISSUE"), stopped, reason: note, operationId }).strict(),
  z.object({ kind: z.literal("BREAKDOWN"), stopped, reason: note, operationId }).strict(),
  z.object({ kind: z.literal("SOS"), operationId }).strict(),
  z
    .object({
      kind: z.literal("FUEL"),
      stopped,
      vendor,
      fullTank: z.boolean(),
      litres: z.number().min(0.01).max(1_000).multipleOf(0.01),
      amountMinor: z.number().int().positive().max(9_999_999),
      odometer,
      operationId,
    })
    .strict(),
  z
    .object({
      kind: z.literal("EXPENSE"),
      stopped,
      vendor,
      amountMinor: z.number().int().positive().max(10_000_000),
      reason: note,
      operationId,
    })
    .strict(),
]);

export type DriverAction = z.infer<typeof driverActionSchema>;
export type DriverRecordView = {
  kind: string;
  recordKey: string;
  recordedAt: Date;
  payload: unknown;
};
type PassengerEvent = { studentId: string; eventType: string };

export function evaluateDriverTrip(
  direction: string,
  manifest: DriverManifest,
  records: readonly DriverRecordView[],
  events: readonly PassengerEvent[],
) {
  const keys = new Set(records.map((record) => record.recordKey));
  const eventsByStudent = new Map<string, Set<string>>();
  for (const event of events) {
    const types = eventsByStudent.get(event.studentId) ?? new Set<string>();
    types.add(event.eventType);
    eventsByStudent.set(event.studentId, types);
  }
  const passengers = manifest.passengers.map(({ studentId, stopId }) => {
    const types = eventsByStudent.get(studentId);
    const exception = Boolean(types?.has("EXCEPTION"));
    const boarded =
      direction === "PICKUP"
        ? Boolean(types?.has("BOARDED"))
        : keys.has("CAMPUS_BOARDED:" + studentId);
    const absent =
      direction === "PICKUP"
        ? Boolean(types?.has("PICKUP_ABSENT"))
        : keys.has("CAMPUS_ABSENT:" + studentId);
    const received = keys.has(
      (direction === "PICKUP" ? "SCHOOL_RECEIVED:" : "HANDOVER:") + studentId,
    );
    return {
      studentId,
      stopId,
      boarded,
      absent,
      received,
      onboard: boarded && !received,
      resolved: !exception && (absent ? !boarded && !received : boarded && received),
    };
  });
  const studentIds = new Set(manifest.passengers.map(({ studentId }) => studentId));
  const extraEvents = events.some((event) => !studentIds.has(event.studentId));
  const stopsPending = manifest.stopIds.filter((id) => !keys.has("STOP_COMPLETED:" + id));
  return {
    passengers,
    stopsPending,
    reconciled:
      !extraEvents &&
      stopsPending.length === 0 &&
      passengers.every(({ resolved }) => resolved) &&
      (direction !== "PICKUP" || keys.has("SCHOOL_ARRIVAL")),
  };
}

export function isInspectionPassed(payload: unknown) {
  const parsed = driverActionSchema.safeParse(payload);
  if (!parsed.success || parsed.data.kind !== "PRECHECK") return false;
  const { vehicle, documents, equipment, fuel } = parsed.data;
  return [vehicle, documents, equipment, fuel].every((result) => result === "PASS");
}
