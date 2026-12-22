import { describe, expect, it } from "vitest";
import {
  driverActionSchema,
  evaluateDriverTrip,
  isInspectionPassed,
  type DriverRecordView,
} from "../src/transport/driver-workflow";
import { driverLocationSchema, driverLocationWindow } from "../src/transport/driver-location";

const studentId = "9d71ac61-23b2-4457-a677-23f5bc0f2305";
const vehicleId = "85c2defe-5265-4975-b820-4d65b30eeb6d";
const stopId = "593de3cb-9046-4598-90c1-0084eec619b0";
const manifest = { vehicleId, stopIds: [stopId], passengers: [{ studentId, stopId }] };
const record = (kind: string, targetId?: string): DriverRecordView => ({
  kind,
  recordKey: targetId ? kind + ":" + targetId : kind,
  recordedAt: new Date(0),
  payload: {},
});
const event = (eventType: string) => ({ studentId, eventType });
const precheck = {
  kind: "PRECHECK",
  stopped: true,
  vehicleId,
  operationId: "test-driver-check-1",
  odometer: 1200,
  vehicle: "PASS",
  documents: "PASS",
  equipment: "PASS",
  fuel: "PASS",
};

describe("driver inspection and submission data", () => {
  it("recognizes a complete passing inspection", () =>
    expect(isInspectionPassed(precheck)).toBe(true));
  it.each(["vehicle", "documents", "equipment", "fuel"])(
    "blocks clearance when %s has an issue",
    (item) => {
      expect(isInspectionPassed({ ...precheck, [item]: "ISSUE" })).toBe(false);
      expect(isInspectionPassed({ ...precheck, [item]: "PENDING" })).toBe(false);
    },
  );
  it("requires assignment confirmation via vehicle id", () => {
    expect(driverActionSchema.safeParse({ ...precheck, vehicleId: "other" }).success).toBe(false);
  });
  it("rejects negative or fractional odometers", () => {
    expect(driverActionSchema.safeParse({ ...precheck, odometer: -1 }).success).toBe(false);
    expect(driverActionSchema.safeParse({ ...precheck, odometer: 0.1 }).success).toBe(false);
  });
  it.each(["HANDOVER", "SCHOOL_RECEIVED", "CAMPUS_BOARDED", "STOP_ARRIVED"])(
    "requires the safely stopped confirmation for %s",
    (kind) => {
      expect(
        driverActionSchema.safeParse({
          kind,
          studentId,
          stopId,
          identityMatched: true,
          stopped: false,
        }).success,
      ).toBe(false);
    },
  );
  it("rejects an unauthorized handover attestation shape", () => {
    expect(
      driverActionSchema.safeParse({
        kind: "HANDOVER_APPROVED",
        studentId,
        identityChecked: true,
        operationId: "test-guardian-check",
      }).success,
    ).toBe(false);
    expect(
      driverActionSchema.safeParse({
        kind: "HANDOVER",
        studentId,
        stopped: true,
        identityMatched: false,
      }).success,
    ).toBe(false);
  });
  it("requires an idempotency key for SOS, with no other payload", () => {
    expect(
      driverActionSchema.safeParse({ kind: "SOS", operationId: "test-emergency-retry" }).success,
    ).toBe(true);
    expect(driverActionSchema.safeParse({ kind: "SOS", delivered: true }).success).toBe(false);
  });
});

describe("driver passenger reconciliation", () => {
  const complete = record("STOP_COMPLETED", stopId);
  const school = record("SCHOOL_ARRIVAL");
  it("requires confirmation of school arrival even if pickup attendance is complete", () => {
    expect(
      evaluateDriverTrip("PICKUP", manifest, [complete], [event("PICKUP_ABSENT")]).reconciled,
    ).toBe(false);
  });
  it("keeps boarded passengers onboard after school arrival until received individually", () => {
    const result = evaluateDriverTrip("PICKUP", manifest, [complete, school], [event("BOARDED")]);
    expect(result.reconciled).toBe(false);
    expect(result.passengers[0]?.onboard).toBe(true);
  });
  it("accepts a completed morning receipt", () => {
    expect(
      evaluateDriverTrip(
        "PICKUP",
        manifest,
        [complete, school, record("SCHOOL_RECEIVED", studentId)],
        [event("BOARDED")],
      ).reconciled,
    ).toBe(true);
  });
  it("requires both boarding and receipt", () => {
    expect(
      evaluateDriverTrip(
        "PICKUP",
        manifest,
        [complete, school, record("SCHOOL_RECEIVED", studentId)],
        [],
      ).reconciled,
    ).toBe(false);
  });
  it("allows a confirmed absence without a receipt", () => {
    expect(
      evaluateDriverTrip("PICKUP", manifest, [complete, school], [event("PICKUP_ABSENT")])
        .reconciled,
    ).toBe(true);
  });
  it("blocks a conflict between boarding and absence", () => {
    expect(
      evaluateDriverTrip(
        "PICKUP",
        manifest,
        [complete, school, record("SCHOOL_RECEIVED", studentId)],
        [event("BOARDED"), event("PICKUP_ABSENT")],
      ).reconciled,
    ).toBe(false);
  });
  it("requires completion of all planned stops", () => {
    expect(
      evaluateDriverTrip("PICKUP", manifest, [school], [event("PICKUP_ABSENT")]).stopsPending,
    ).toEqual([stopId]);
    expect(
      evaluateDriverTrip("PICKUP", manifest, [school], [event("PICKUP_ABSENT")]).reconciled,
    ).toBe(false);
  });
  it("requires physical handover after school boarding", () => {
    const boarding = record("CAMPUS_BOARDED", studentId);
    expect(
      evaluateDriverTrip(
        "DROP",
        manifest,
        [complete, boarding, record("HANDOVER_APPROVED", studentId)],
        [],
      ).reconciled,
    ).toBe(false);
    expect(
      evaluateDriverTrip("DROP", manifest, [complete, boarding, record("HANDOVER", studentId)], [])
        .reconciled,
    ).toBe(true);
  });
  it("leaves a student onboard during a guardian hold", () => {
    const output = evaluateDriverTrip(
      "DROP",
      manifest,
      [complete, record("CAMPUS_BOARDED", studentId), record("HANDOVER_HOLD", studentId)],
      [],
    );
    expect(output.passengers[0]).toMatchObject({ onboard: true, resolved: false });
  });
  it("prevents closing a manifest with additional historical passengers", () => {
    expect(
      evaluateDriverTrip(
        "DROP",
        manifest,
        [complete, record("CAMPUS_ABSENT", studentId)],
        [{ studentId: "removed", eventType: "BOARDED" }],
      ).reconciled,
    ).toBe(false);
  });
  it("does not treat the legacy record of an unresolved exception as a handover", () => {
    expect(
      evaluateDriverTrip(
        "DROP",
        manifest,
        [complete, record("CAMPUS_BOARDED", studentId), record("HANDOVER", studentId)],
        [event("EXCEPTION")],
      ).reconciled,
    ).toBe(false);
  });
});

describe("driver location acceptance", () => {
  const now = 1_800_000_000_000;
  it("accepts a recent location captured since start", () =>
    expect(driverLocationWindow(now - 1000, now - 10_000, now)).toBe(true));
  it("rejects a location captured before start", () =>
    expect(driverLocationWindow(now - 11_000, now - 10_000, now)).toBe(false));
  it("rejects stale location replays", () =>
    expect(driverLocationWindow(now - 91_000, now - 100_000, now)).toBe(false));
  it("rejects implausibly future locations", () =>
    expect(driverLocationWindow(now + 6000, now - 10_000, now)).toBe(false));
  it.each([{ latitude: 100 }, { longitude: -181 }, { accuracy: 360 }, { accuracy: 0 }])(
    "rejects invalid GPS sample %j",
    (invalid) => {
      expect(
        driverLocationSchema.safeParse({
          latitude: 20,
          longitude: 70,
          accuracy: 25,
          timestamp: now,
          ...invalid,
        }).success,
      ).toBe(false);
    },
  );
  it("does not accept a client-supplied vehicle identifier", () => {
    expect(
      driverLocationSchema.safeParse({
        latitude: 20,
        longitude: 70,
        accuracy: 25,
        timestamp: now,
        vehicleId,
      }).success,
    ).toBe(false);
  });
});
