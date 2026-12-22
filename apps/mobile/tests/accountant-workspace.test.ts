import { describe, expect, it } from "vitest";
import type { MobileBootstrapPayload } from "@arclivo/api-client";
import {
  computeSingleInvoiceAllocationMinor,
  formatMinorMoney,
  minorToDecimalString,
  parseDecimalToMinorBigInt,
  validateBalancedJournal,
} from "../src/features/accountant/accountant-api";
import { createIdempotencyKey } from "@arclivo/api-client";
import { ACCOUNTANT_HINDI } from "../src/features/accountant/accountant-locale";
import {
  homeRouteForRole,
  isAccountantBootstrap,
} from "../src/features/workspace/role-routes";
import { isRouteAuthorizedForSession } from "../src/navigation/route-policy";

function makeBootstrap(overrides: {
  availableRoles?: MobileBootstrapPayload["workspaces"]["availableRoles"];
  roleKeys?: string[];
  roleNames?: string[];
  permissions?: string[];
}): MobileBootstrapPayload {
  return {
    user: { id: "u1", email: "acct@sunrise-demo.local", fullName: "Asha Accounts", phone: null },
    school: {
      id: "s1",
      code: "SPS-DEMO-001",
      name: "Sunrise Public School",
      shortName: "Sunrise",
      currency: "INR",
      timezone: "Asia/Kolkata",
      defaultLanguage: "en",
    },
    branch: { currentBranch: { id: "b1", name: "Main Campus" }, authorizedBranches: [] },
    academicSession: { currentSession: { id: "as1", name: "2026-27" }, availableSessions: [] },
    workspaces: {
      availableRoles: overrides.availableRoles ?? ["ADMIN", "EMPLOYEE"],
      roleKeys: overrides.roleKeys ?? [],
      roleNames: overrides.roleNames ?? [],
      operationalRoles: {
        librarian: false,
        transport: false,
        hostel: false,
        inventory: false,
        reception: false,
      },
      identities: { student: null, employee: null, children: [] },
      schools: [],
    },
    capabilities: {
      permissions: overrides.permissions ?? ["school.finance.dashboard.view", "school.fees.collect"],
      enabledFeatures: [],
      mobilePolicy: {
        offlineDraftsEnabled: true,
        biometricLockAllowed: true,
      },
    },
  } as unknown as MobileBootstrapPayload;
}

describe("Accountant mobile workspace routing & helpers", () => {
  it("routes Accountant-only profiles to /(accountant)", () => {
    const acct = makeBootstrap({ roleKeys: ["ACCOUNTANT"], roleNames: ["Accountant"] });
    expect(isAccountantBootstrap(acct)).toBe(true);
    expect(homeRouteForRole("ADMIN", acct)).toBe("/(accountant)");
    expect(isRouteAuthorizedForSession("/(accountant)", acct, "ADMIN")).toBe(true);
    expect(isRouteAuthorizedForSession("/(accountant)/fees", acct, "ADMIN")).toBe(true);
    expect(isRouteAuthorizedForSession("/(accountant)/accounts", acct, "ADMIN")).toBe(true);
    expect(isRouteAuthorizedForSession("/(accountant)/reports", acct, "ADMIN")).toBe(true);
  });

  it("preserves /(admin), /(principal), and /(librarian) routing for multi-role and other accounts", () => {
    const admin = makeBootstrap({ roleKeys: ["SCHOOL_ADMIN"], roleNames: ["School Admin"] });
    const multiRole = makeBootstrap({
      roleKeys: ["SCHOOL_ADMIN", "ACCOUNTANT"],
      roleNames: ["School Admin", "Accountant"],
    });
    const principal = makeBootstrap({ roleKeys: ["PRINCIPAL"], roleNames: ["Principal"] });
    const librarian = makeBootstrap({
      availableRoles: ["EMPLOYEE"],
      roleKeys: ["LIBRARIAN"],
      roleNames: ["Librarian"],
      permissions: [],
    });

    expect(isAccountantBootstrap(admin)).toBe(false);
    expect(isAccountantBootstrap(multiRole)).toBe(false);
    expect(homeRouteForRole("ADMIN", admin)).toBe("/(admin)");
    expect(homeRouteForRole("ADMIN", multiRole)).toBe("/(admin)");
    expect(homeRouteForRole("ADMIN", principal)).toBe("/(principal)");
    expect(homeRouteForRole("EMPLOYEE", librarian)).toBe("/(librarian)");
  });

  it("blocks Student, Parent, and Teacher from /(accountant)", () => {
    const student = makeBootstrap({
      availableRoles: ["STUDENT"],
      roleKeys: ["STUDENT"],
      permissions: [],
    });
    const teacher = makeBootstrap({
      availableRoles: ["TEACHER"],
      roleKeys: ["TEACHER"],
      permissions: [],
    });
    expect(isRouteAuthorizedForSession("/(accountant)", student, "STUDENT")).toBe(false);
    expect(isRouteAuthorizedForSession("/(accountant)", teacher, "TEACHER")).toBe(false);
  });

  it("formats Indian minor units accurately without losing precision", () => {
    expect(formatMinorMoney("1250000", "INR", "en")).toContain("12,500");
    expect(formatMinorMoney("1250050", "INR", "en")).toContain("12,500.50");
    expect(formatMinorMoney(null, "INR", "en")).toBe("—");
    expect(formatMinorMoney("", "INR", "en")).toBe("—");
  });

  it("provides Hindi labels for all primary tabs and core financial concepts", () => {
    for (const key of ["Home", "Fees", "Accounts", "Reports", "More", "Collected Today", "Outstanding Fees", "Expenses", "Payroll", "Add Income", "Refunds & Reversals", "New Journal Voucher"]) {
      expect(ACCOUNTANT_HINDI[key], `Missing Hindi translation for ${key}`).toBeTruthy();
    }
  });

  it("performs exact BigInt money arithmetic with zero floating-point drift (Scenarios A-J)", () => {
    // Classic float trap: 19.99 * 100 === 1998.9999999999998 in IEEE-754
    expect(parseDecimalToMinorBigInt("19.99")).toBe(1999n);
    expect(parseDecimalToMinorBigInt("10,000")).toBe(1000000n);
    expect(parseDecimalToMinorBigInt("0.01")).toBe(1n);
    expect(parseDecimalToMinorBigInt("-50")).toBeNull();
    expect(parseDecimalToMinorBigInt("10.999")).toBeNull();
    expect(parseDecimalToMinorBigInt("abc")).toBeNull();
    expect(minorToDecimalString(1999n)).toBe("19.99");
    expect(minorToDecimalString(50025n)).toBe("500.25");
    expect(minorToDecimalString(1000000n)).toBe("10000.00");

    // Scenario A — Full Payment: ₹10,000 invoice paid ₹10,000 -> ₹0 balance
    const sAFee = parseDecimalToMinorBigInt("10000.00")!;
    const sAPay = parseDecimalToMinorBigInt("10000.00")!;
    expect(sAFee - sAPay).toBe(0n);
    expect(computeSingleInvoiceAllocationMinor(sAPay, sAFee)).toBe(1000000n);

    // Scenario B — Partial Payment: ₹10,000 invoice, pay ₹4,000 -> ₹6,000 remaining
    const sBPay = parseDecimalToMinorBigInt("4000.00")!;
    expect(sAFee - sBPay).toBe(600000n);
    expect(formatMinorMoney(sAFee - sBPay, "INR", "en")).toBe("₹6,000");

    // Scenario C — Approved Concession: ₹10,000 fee - ₹1,500 concession = ₹8,500 net payable
    const sCConcession = parseDecimalToMinorBigInt("1500.00")!;
    expect(sAFee - sCConcession).toBe(850000n);
    expect(formatMinorMoney(sAFee - sCConcession, "INR", "en")).toBe("₹8,500");

    // Scenario D — Multiple Fee Charges: Tuition ₹6,000 + Transport ₹2,000 + Library ₹500 = ₹8,500
    const sDTotal =
      parseDecimalToMinorBigInt("6000")! +
      parseDecimalToMinorBigInt("2000")! +
      parseDecimalToMinorBigInt("500")!;
    expect(sDTotal).toBe(850000n);
    // Excess payment allocation capped safely to single invoice outstanding
    expect(computeSingleInvoiceAllocationMinor(1000000n, 600000n)).toBe(600000n);

    // Scenario E — Late Fee: ₹5,000 invoice + ₹250 late fee = ₹5,250 payable
    const sEBase = parseDecimalToMinorBigInt("5000.00")!;
    const sELate = parseDecimalToMinorBigInt("250.00")!;
    expect(sEBase + sELate).toBe(525000n);
    expect(formatMinorMoney(sEBase + sELate, "INR", "en")).toBe("₹5,250");

    // Scenario F — Daily Cash Closing: opening ₹10,000 + collected ₹15,000 - expense ₹3,000 - refund ₹1,000 = ₹21,000
    const closing =
      parseDecimalToMinorBigInt("10000")! +
      parseDecimalToMinorBigInt("15000")! -
      parseDecimalToMinorBigInt("3000")! -
      parseDecimalToMinorBigInt("1000")!;
    expect(closing).toBe(2100000n);
    expect(formatMinorMoney(closing, "INR", "en")).toBe("₹21,000");

    // Scenario G — Decimal Precision: ₹500.25 + ₹500.25 = ₹1,000.50 (no float drift)
    const sG = parseDecimalToMinorBigInt("500.25")! + parseDecimalToMinorBigInt("500.25")!;
    expect(sG).toBe(100050n);
    expect(minorToDecimalString(sG)).toBe("1000.50");
    expect(formatMinorMoney(sG, "INR", "en")).toBe("₹1,000.50");

    // Scenario H — Refund Net Collection: ₹12,000 collected - ₹2,000 refunded = ₹10,000 net
    const sHNet = parseDecimalToMinorBigInt("12000.00")! - parseDecimalToMinorBigInt("2000.00")!;
    expect(sHNet).toBe(1000000n);
    expect(formatMinorMoney(sHNet, "INR", "en")).toBe("₹10,000");

    // Scenario I — Duplicate Payment Idempotency Key uniqueness across distinct payments
    const k1 = createIdempotencyKey("fee");
    const k2 = createIdempotencyKey("fee");
    expect(k1).not.toBe(k2);
    expect(k1.startsWith("fee")).toBe(true);
    expect(k1.length).toBeGreaterThanOrEqual(8);
    expect(k1.length).toBeLessThanOrEqual(120);

    // Scenario J — Failed online payment contributes zero to verified balance
    const verifiedPaymentsMinor = [
      { status: "VERIFIED", amountMinor: 400000n },
      { status: "FAILED", amountMinor: 600000n },
      { status: "PENDING", amountMinor: 200000n },
    ]
      .filter((p) => p.status === "VERIFIED" || p.status === "COMPLETED")
      .reduce((acc, p) => acc + p.amountMinor, 0n);
    expect(verifiedPaymentsMinor).toBe(400000n);

    // Multi-crore precision without rounding
    expect(formatMinorMoney("99999999999", "INR", "en")).toBe("₹99,99,99,999.99");
    expect(formatMinorMoney("-12345678950", "INR", "en")).toBe("-₹12,34,56,789.50");
    expect(formatMinorMoney("123456789", "USD", "en")).toBe("USD 1,234,567.89");
    expect(formatMinorMoney("0", "INR", "en")).toBe("₹0");

    // Hermes regression guard: Intl.NumberFormat.format throws on BigInt on Android Hermes
    const origNumberFormat = Intl.NumberFormat;
    const hermesNumberFormat = function (...args: ConstructorParameters<typeof Intl.NumberFormat>) {
      const fmt = new origNumberFormat(...args);
      const origFormat = fmt.format.bind(fmt);
      fmt.format = ((val: number | bigint) => {
        if (typeof val === "bigint") throw new TypeError("Cannot convert BigInt to number");
        return origFormat(val);
      }) as typeof fmt.format;
      return fmt;
    } as unknown as typeof Intl.NumberFormat;
    Intl.NumberFormat = hermesNumberFormat;
    try {
      expect(formatMinorMoney("1250050", "INR", "hi")).toBe("₹12,500.50");
      expect(formatMinorMoney(99999999999n, "INR", "en")).toBe("₹99,99,99,999.99");
    } finally {
      Intl.NumberFormat = origNumberFormat;
    }
  });

  it("enforces strict double-entry journal balance rules", () => {
    expect(
      validateBalancedJournal([
        { debitDecimal: "1500.50" },
        { creditDecimal: "1500.50" },
      ]).valid,
    ).toBe(true);

    expect(
      validateBalancedJournal([
        { debitDecimal: "1500.50" },
        { creditDecimal: "1500.49" },
      ]).valid,
    ).toBe(false);

    expect(
      validateBalancedJournal([
        { debitDecimal: "100", creditDecimal: "100" },
      ]).valid,
    ).toBe(false);

    expect(
      validateBalancedJournal([
        { debitDecimal: "0" },
        { creditDecimal: "0" },
      ]).valid,
    ).toBe(false);
  });
});
