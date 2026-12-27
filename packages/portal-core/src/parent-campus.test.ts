import { describe, expect, it } from "vitest";
import {
  childMeetings,
  filterLoans,
  hostelTimes,
  meetingTimes,
  profileCorrection,
} from "./parent-campus";

describe("Guardian communication and services", () => {
  it("keeps siblings and rescheduling choices separate", () => {
    const a = { studentId: "1", meetingId: "art", status: "CONFIRMED" },
      b = { studentId: "2", meetingId: "math", status: "PENDING" };
    const choices = [{ meetingId: "art" }, { meetingId: "math" }];
    const result = childMeetings(choices, [a, b], "1");
    expect(result.bookings).toEqual([a]);
    expect(result.slots).toEqual([choices[1]]);
    expect(result.alternatives(a)).toEqual([choices[0]]);
    expect(result.alternatives(b)).toEqual([]);
    expect(childMeetings(choices, [{ ...a, status: "CANCELLED_BY_PARENT" }], "1").slots).toEqual(
      choices,
    );
    expect(meetingTimes("2026-09-01T03:30:00Z", "2026-09-01T04:00:00Z", "Asia/Kolkata")).toMatch(
      /9:00.*9:30/,
    );
  });
  it("converts school wall time to UTC and rejects missing hours, impossible dates and reversed times", () => {
    expect(hostelTimes("2027-01-10T01:30", "2027-01-10T18:00", "Asia/Kolkata", 0)).toEqual({
      departureAt: "2027-01-09T20:00:00.000Z",
      returnBy: "2027-01-10T12:30:00.000Z",
    });
    for (const start of ["2027-02-30T12:00", "2027-03-14T02:30", "2027-04-30T10:00", "bad"])
      expect(hostelTimes(start, "2027-04-30T09:00", "America/New_York", 0).error).toBeTruthy();
    expect(
      hostelTimes("2020-01-10T01:30", "2027-01-10T18:00", "Asia/Kolkata", Date.parse("2026-01-01"))
        .error,
    ).toMatch(/future/);
  });
  it("filters open, overdue and returned books by title and barcode", () => {
    const a = { bookTitle: "Algebra", barcode: "ZZ", isOverdue: true, status: "ACTIVE" },
      b = { ...a, bookTitle: "History", isOverdue: false, status: "RETURNED" };
    expect(filterLoans([a, b], "Borrowed", " zz")).toEqual([a]);
    expect(filterLoans([a, b], "Overdue")).toEqual([a]);
    expect(filterLoans([a, b], "History", "hist")).toEqual([b]);
  });
  it("uses the guardian ID for contact corrections and the student ID for name corrections", () => {
    const profile = { student: { id: "s", name: "Ana" }, guardian: { id: "g", phone: "123" } };
    expect(profileCorrection(profile, "GUARDIAN", "phone", " 456 ", " Update ")).toEqual({
      type: "profile_correction",
      entityType: "GUARDIAN",
      entityId: "g",
      currentValues: { phone: "123" },
      requestedValues: { phone: "456" },
      reason: "Update",
    });
    expect(profileCorrection(profile, "STUDENT", "name", "Anna", "Typo").entityId).toBe("s");
  });
});
