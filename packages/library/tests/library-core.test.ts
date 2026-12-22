import { describe, expect, it } from "vitest";
import { isValidIsbn, normalizeIsbn } from "../src/catalog/index";
import {
  calculateDueAt,
  calculateOverdueFine,
  canRenewLoan,
  getSchoolDayBoundaries,
  getCopyStatusAfterReturn,
} from "../src/circulation/index";
import {
  cancelLibraryReservationSchema,
  createMemberSchema,
  isbnSchema,
  issueLibraryLoanSchema,
  listLibraryReservationsQuerySchema,
  returnLibraryCopyByBarcodeSchema,
} from "../src/schemas/index";

describe("library catalog and circulation rules", () => {
  it("normalizes and validates ISBN checksums", () => {
    expect(normalizeIsbn("978-0-306-40615-7")).toBe("9780306406157");
    expect(isValidIsbn("978-0-306-40615-7")).toBe(true);
    expect(isValidIsbn("978-0-306-40615-8")).toBe(false);
    expect(isbnSchema.safeParse("0-8044-2957-X").success).toBe(true);
  });

  it("calculates due dates by UTC calendar days, not local DST boundaries", () => {
    expect(calculateDueAt(new Date("2026-03-07T23:30:00-05:00"), 14).toISOString()).toBe(
      "2026-03-22T00:00:00.000Z",
    );
    expect(() => calculateDueAt(new Date(), 0)).toThrow(RangeError);
  });

  it("uses the school's local calendar day for dashboard timestamps and date-only due dates", () => {
    const eveningInKolkata = new Date("2026-12-17T19:00:00Z");
    const kolkata = getSchoolDayBoundaries(eveningInKolkata, "Asia/Kolkata");
    expect(kolkata.dateStartsAt.toISOString()).toBe("2026-12-18T00:00:00.000Z");
    expect(kolkata.dateEndsAt.toISOString()).toBe("2026-12-19T00:00:00.000Z");
    expect(kolkata.startsAt.toISOString()).toBe("2026-12-17T18:30:00.000Z");
    expect(kolkata.endsAt.toISOString()).toBe("2026-12-18T18:30:00.000Z");

    const springForward = getSchoolDayBoundaries(
      new Date("2026-03-08T16:00:00Z"),
      "America/New_York",
    );
    expect(springForward.endsAt.getTime() - springForward.startsAt.getTime()).toBe(
      23 * 60 * 60_000,
    );
    expect(() => getSchoolDayBoundaries(eveningInKolkata, "invalid/school-zone")).toThrow(
      RangeError,
    );
  });

  it("calculates overdue amounts in integer minor units with grace days", () => {
    expect(
      calculateOverdueFine({
        dueAt: new Date("2026-04-10T00:00:00Z"),
        returnedAt: new Date("2026-04-15T16:00:00Z"),
        graceDays: 1,
        fineMinorPerDay: 200n,
      }),
    ).toEqual({ overdueDays: 4, amountMinor: 800n });
  });

  it("does not make a damaged return available and prevents renewals against a queue", () => {
    expect(getCopyStatusAfterReturn("DAMAGED")).toBe("DAMAGED");
    expect(getCopyStatusAfterReturn("GOOD")).toBe("AVAILABLE");
    expect(
      canRenewLoan({
        status: "ACTIVE",
        renewalCount: 0,
        maxRenewals: 2,
        hasActiveReservation: true,
      }),
    ).toBe(false);
    expect(
      canRenewLoan({
        status: "ACTIVE",
        renewalCount: 1,
        maxRenewals: 2,
        hasActiveReservation: false,
      }),
    ).toBe(true);
  });

  it("requires a real identity and an idempotency key before circulation writes", () => {
    const uuid = "00000000-0000-4000-8000-000000000001";
    expect(
      createMemberSchema.safeParse({
        libraryId: uuid,
        memberType: "STUDENT",
        membershipNo: "M-1",
        validFrom: "2026-01-01",
      }).success,
    ).toBe(false);
    expect(
      issueLibraryLoanSchema.safeParse({ memberId: uuid, copyId: uuid, idempotencyKey: "short" })
        .success,
    ).toBe(false);
  });

  it("validates reservation browsing, cancellation, and barcode return payloads", () => {
    const uuid = "00000000-0000-4000-8000-000000000001";
    expect(
      listLibraryReservationsQuerySchema.safeParse({ libraryId: uuid, status: "WAITING" }).success,
    ).toBe(true);
    expect(listLibraryReservationsQuerySchema.safeParse({ libraryId: "not-a-uuid" }).success).toBe(
      false,
    );
    expect(
      cancelLibraryReservationSchema.safeParse({ reason: "Member requested cancellation" }).success,
    ).toBe(true);
    expect(
      returnLibraryCopyByBarcodeSchema.safeParse({ barcode: "LIB-0008", condition: "GOOD" })
        .success,
    ).toBe(true);
    expect(
      returnLibraryCopyByBarcodeSchema.safeParse({ barcode: "", condition: "GOOD" }).success,
    ).toBe(false);
  });
});
