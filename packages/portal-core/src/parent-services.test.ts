import { describe, it, expect } from "vitest";
import {
  paymentMinor,
  paymentInput,
  payableInvoice,
  orderState,
  paymentNotice,
  sessionMonth,
  attendanceHoliday,
  parentLeaveError,
  canWithdrawLeave,
} from "./parent-services";

describe("Parent fee amounts", () => {
  it("keeps exact paise for partial payments and full balances", () => {
    expect(paymentMinor("1.01", "102")).toBe("101");
    expect(paymentMinor("0.1", 10)).toBe("10");
    expect(paymentInput("5")).toBe("0.05");
    expect(paymentMinor(paymentInput("999999999999"), "999999999999")).toBe("999999999999");
  });
  it.each(["0", "0.00", "-1", "1e2", "0.009", "1.03", "1,00", "", "NaN"])(
    "rejects invalid amount %s",
    (value) => {
      expect(paymentMinor(value, "102")).toBeNull();
    },
  );
  it("handles settled, draft and expired orders", () => {
    expect(
      payableInvoice({ status: "ISSUED", derivedStatus: "PAID", outstandingMinor: "500" }),
    ).toBe(false);
    expect(payableInvoice({ status: "DRAFT", outstandingMinor: "500" })).toBe(false);
    expect(payableInvoice({ status: "PARTIALLY_PAID", outstandingMinor: 1 })).toBe(true);
    expect(
      orderState({ status: "CREATED", expiresAt: "2025-03-01" }, Date.parse("2025-03-02")),
    ).toBe("EXPIRED");
    expect(
      orderState({ status: "CAPTURED", expiresAt: "2025-03-01" }, Date.parse("2025-03-02")),
    ).toBe("CAPTURED");
    expect(paymentNotice("MISMATCH")).not.toContain("verified");
  });
});
describe("Parent dates and leave", () => {
  it("moves into the enrolled session and honors a working override", () => {
    expect(sessionMonth({ startMonth: "2024-04", endMonth: "2025-03" }, "2026-04")).toBe("2025-03");
    const holiday = { startDate: "2026-02-01", endDate: "2026-02-10", isWorkingOverride: false };
    expect(
      attendanceHoliday([holiday, { ...holiday, isWorkingOverride: true }], "2026-02-05"),
    ).toBeNull();
  });
  it("checks calendar validity and half day eligibility", () => {
    const d = "2024-02-29";
    expect(parentLeaveError(d, d, "FIRST_HALF", "Travel", true)).toBeNull();
    expect(parentLeaveError("2025-02-29", "2025-03-01", "FULL_DAY", "Travel", true)).toBeTruthy();
    expect(parentLeaveError(d, "2024-03-01", "FIRST_HALF", "Travel", true)).toBeTruthy();
    expect(parentLeaveError(d, d, "FIRST_HALF", "Travel", false)).toBeTruthy();
    expect(parentLeaveError(d, d, "FULL_DAY", " ", true)).toBeTruthy();
    expect(canWithdrawLeave("APPROVED")).toBe(false);
    expect(canWithdrawLeave("PENDING_APPROVAL")).toBe(true);
  });
});
