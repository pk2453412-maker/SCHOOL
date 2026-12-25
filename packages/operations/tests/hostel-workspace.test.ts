import { describe, expect, it } from "vitest";
import {
  hostelLabels,
  hostelRecordSchema,
  hostelSessionSchema,
  nextHostelRecordStatus,
  hostelOccupancy,
  canQueueHostelDraft,
} from "../src/hostel/index";
const id = "11111111-1111-4111-8111-111111111111";
describe("Hostel operational invariants", () => {
  it("counts reservations, under maintenance, and out-of-service beds accurately", () => {
    expect(
      hostelOccupancy(
        ["AVAILABLE", "OCCUPIED", "RESERVED", "MAINTENANCE", "INACTIVE"].map((status) => ({
          status,
        })),
      ),
    ).toEqual({
      total: 5,
      available: 1,
      occupied: 1,
      reserved: 1,
      unavailable: 1,
      inactive: 1,
      percentage: 20,
    });
    expect(
      hostelOccupancy(
        ["AVAILABLE", "OCCUPIED", "UNDER_MAINTENANCE", "OUT_OF_SERVICE"].map((status) => ({
          status,
        })),
      ),
    ).toEqual({
      total: 4,
      available: 1,
      occupied: 1,
      reserved: 0,
      unavailable: 1,
      inactive: 1,
      percentage: 25,
    });
    expect(hostelLabels.UNDER_MAINTENANCE).toEqual(["Under maintenance", "रखरखाव में"]);
    expect(hostelLabels.OUT_OF_SERVICE).toEqual(["Out of service", "सेवा से बाहर"]);
    expect(hostelOccupancy([]).percentage).toBe(0);
  });
  it("does not allow visitor arrival without prior approval", () => {
    expect(() => nextHostelRecordStatus("VISITOR", "SUBMITTED", "CHECK_IN")).toThrow();
    expect(nextHostelRecordStatus("VISITOR", "APPROVED", "CHECK_IN")).toBe("CHECKED_IN");
    expect(nextHostelRecordStatus("VISITOR", "CHECKED_IN", "CHECK_OUT")).toBe("CHECKED_OUT");
    expect(() => nextHostelRecordStatus("VISITOR", "CHECKED_OUT", "CHECK_OUT")).toThrow();
  });
  it("keeps emergency submission, acknowledgement and resolution separate", () => {
    expect(nextHostelRecordStatus("EMERGENCY", "SUBMITTED", "ACKNOWLEDGE")).toBe("ACKNOWLEDGED");
    expect(() => nextHostelRecordStatus("EMERGENCY", "ACKNOWLEDGED", "COMPLETE")).toThrow();
    expect(nextHostelRecordStatus("EMERGENCY", "ACKNOWLEDGED", "RESOLVE")).toBe("RESOLVED");
  });
  it("requires approval before menu publication", () => {
    expect(() => nextHostelRecordStatus("MENU", "SUBMITTED", "PUBLISH")).toThrow();
    expect(nextHostelRecordStatus("MENU", "APPROVED", "PUBLISH")).toBe("PUBLISHED");
    expect(() => nextHostelRecordStatus("WELFARE", "APPROVED", "PUBLISH")).toThrow();
  });
  it("requires completed maintenance before explicit room clearance", () => {
    expect(() => nextHostelRecordStatus("MAINTENANCE", "IN_PROGRESS", "CLEAR_ROOM")).toThrow();
    expect(nextHostelRecordStatus("MAINTENANCE", "COMPLETED", "CLEAR_ROOM")).toBe("CLEARED");
    expect(() => nextHostelRecordStatus("INSPECTION", "COMPLETED", "CLEAR_ROOM")).toThrow();
  });
  it("preserves unresolved exceptions when following up", () => {
    expect(nextHostelRecordStatus("EXCEPTION", "SUBMITTED", "FOLLOW_UP")).toBe("SUBMITTED");
    expect(() => nextHostelRecordStatus("EXCEPTION", "CLOSED", "FOLLOW_UP")).toThrow();
  });
  it("separates meal participation from roll call", () => {
    expect(
      hostelSessionSchema.safeParse({
        hostelId: id,
        date: "2026-12-22",
        session: "MESS",
        observations: [{ allocationId: id, status: "PRESENT", expectedVersion: 0 }],
        idempotencyKey: "attendance-1",
      }).success,
    ).toBe(false);
  });
  it("rejects duplicate residents in a batch", () => {
    const observation = { allocationId: id, status: "PRESENT", expectedVersion: 0 };
    expect(
      hostelSessionSchema.safeParse({
        hostelId: id,
        date: "2026-12-22",
        session: "NIGHT",
        observations: [observation, observation],
        idempotencyKey: "attendance-2",
      }).success,
    ).toBe(false);
  });
  it("rejects unknown fields and unsafe attachment references", () => {
    const valid = {
      hostelId: id,
      kind: "MAINTENANCE",
      title: "Water leak",
      description: "Pipe leaking",
      idempotencyKey: "maintenance-1",
    };
    expect(hostelRecordSchema.safeParse(valid).success).toBe(true);
    expect(hostelRecordSchema.safeParse({ ...valid, schoolId: id }).success).toBe(false);
    expect(
      hostelRecordSchema.safeParse({
        ...valid,
        attachments: ["https://public.example/private.pdf"],
      }).success,
    ).toBe(false);
  });
  it("never queues approvals, departures or confidential records", () => {
    for (const action of [
      "APPROVE_LEAVE",
      "RELEASE",
      "OUTPASS",
      "CHECKOUT",
      "WELFARE",
      "MEDICAL",
      "DISCIPLINE",
      "COMPLAINT",
    ])
      expect(canQueueHostelDraft(action)).toBe(false);
    for (const action of ["INSPECTION", "HOUSEKEEPING", "MAINTENANCE", "MEAL", "HANDOVER"])
      expect(canQueueHostelDraft(action)).toBe(true);
  });
});
