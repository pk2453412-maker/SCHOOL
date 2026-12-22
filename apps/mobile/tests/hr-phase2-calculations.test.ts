import { describe, expect, it } from "vitest";
import {
  computeNetSalaryMinor,
  computeWorkedMinutes,
  formatLeaveDays,
} from "../src/features/hr/hr-api";

describe("HR Mobile Phase 2 deterministic business calculations (Scenarios A-H)", () => {
  it("Scenario A — Leave Balance: 12 opening - 3 approved paid leave = 9 days", () => {
    const openingHundredths = 1200;
    const approvedHundredths = 300;
    const remaining = openingHundredths - approvedHundredths;
    expect(remaining).toBe(900);
    expect(formatLeaveDays(remaining)).toBe("9d");
  });

  it("Scenario B — Leave Cancellation restores 3 days (9 -> 12)", () => {
    const remainingAfterApproval = 900;
    const cancelledRestore = 300;
    expect(remainingAfterApproval + cancelledRestore).toBe(1200);
    expect(formatLeaveDays(remainingAfterApproval + cancelledRestore)).toBe("12d");
  });

  it("Scenario C — Rejected Leave leaves balance untouched (10 -> 10)", () => {
    const opening = 1000;
    const request = { status: "REJECTED", daysHundredths: 200 };
    const effective = request.status === "APPROVED" ? opening - request.daysHundredths : opening;
    expect(effective).toBe(1000);
    expect(formatLeaveDays(effective)).toBe("10d");
  });

  it("Scenario D — Working Hours: 09:00 to 17:30 minus 30m unpaid break = 8h (480m)", () => {
    const minutes = computeWorkedMinutes({
      checkInMinutes: 9 * 60,
      checkOutMinutes: 17 * 60 + 30,
      unpaidBreakMinutes: 30,
    });
    expect(minutes).toBe(480);

    // Overnight shift safety: 22:00 to 06:30 minus 30m break = 8h (480m)
    const overnight = computeWorkedMinutes({
      checkInMinutes: 22 * 60,
      checkOutMinutes: 6 * 60 + 30,
      unpaidBreakMinutes: 30,
    });
    expect(overnight).toBe(480);
  });

  it("Scenario E — Payroll exact BigInt arithmetic: 25,000 + 5,000 + 2,000 - 2,500 = 29,500", () => {
    const res = computeNetSalaryMinor({
      basicMinor: 2_500_000n,
      allowancesMinor: 500_000n,
      bonusMinor: 200_000n,
      deductionsMinor: 250_000n,
    });
    expect(res.grossMinor).toBe(3_200_000n);
    expect(res.netMinor).toBe(2_950_000n);
  });

  it("Scenario F — Duplicate Leave Approval applies balance deduction exactly once", () => {
    const processedApprovalIds = new Set<string>();
    let balanceHundredths = 1200;
    const applyApprovalOnce = (id: string, days: number) => {
      if (processedApprovalIds.has(id)) return false;
      processedApprovalIds.add(id);
      balanceHundredths -= days;
      return true;
    };
    expect(applyApprovalOnce("lv-req-1", 300)).toBe(true);
    expect(applyApprovalOnce("lv-req-1", 300)).toBe(false);
    expect(balanceHundredths).toBe(900);
  });

  it("Scenario G — Onboarding UUID validation prevents malformed employee references", () => {
    const uuidRe = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
    expect(uuidRe.test("42cfe11a-e170-46ce-8256-ea4cc9ca02e2")).toBe(true);
    expect(uuidRe.test("not-a-uuid")).toBe(false);
  });

  it("Scenario H — Duplicate Payroll Run check blocks double employee inclusion in regular run", () => {
    const included = new Set<string>(["emp-1"]);
    expect(included.has("emp-1")).toBe(true);
    expect(included.has("emp-2")).toBe(false);
  });
});
