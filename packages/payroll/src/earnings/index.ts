import { multiplyRatioRoundHalfUp } from "@arclivo/finance/money";
import type { SalaryComponentSpec } from "../types/index";

export interface CalculatedEarningLine {
  code: string;
  name: string;
  amountMinor: bigint;
  isProrated: boolean;
}

export function prorateComponentMinor(
  monthlyAmountMinor: bigint,
  payableUnits: number,
  denominatorUnits: number,
): bigint {
  if (monthlyAmountMinor < 0n) {
    throw new RangeError("Salary component amount cannot be negative");
  }
  if (denominatorUnits <= 0) {
    throw new RangeError("Proration denominator must be positive");
  }
  if (payableUnits <= 0 || monthlyAmountMinor === 0n) return 0n;
  if (payableUnits === denominatorUnits) return monthlyAmountMinor;
  return multiplyRatioRoundHalfUp(
    monthlyAmountMinor,
    BigInt(Math.round(payableUnits * 100)),
    BigInt(Math.round(denominatorUnits * 100)),
  );
}

export function buildSegmentedEarnings(input: {
  segments: ReadonlyArray<{
    payableUnits: number;
    denominatorUnits: number;
    basicMinor: bigint;
    hraMinor: bigint;
    travelAllowanceMinor: bigint;
    specialAllowanceMinor: bigint;
    otherAllowances?: readonly SalaryComponentSpec[];
  }>;
  overtimeMinor?: bigint;
  bonusMinor?: bigint;
  incentivesMinor?: bigint;
  arrearsMinor?: bigint;
  reimbursementMinor?: bigint;
}): {
  lines: CalculatedEarningLine[];
  grossEarningsMinor: bigint;
} {
  let basic = 0n;
  let hra = 0n;
  let ta = 0n;
  let special = 0n;
  const customMap = new Map<string, { name: string; amount: bigint; prorated: boolean }>();

  for (const seg of input.segments) {
    basic += prorateComponentMinor(seg.basicMinor, seg.payableUnits, seg.denominatorUnits);
    hra += prorateComponentMinor(seg.hraMinor, seg.payableUnits, seg.denominatorUnits);
    ta += prorateComponentMinor(seg.travelAllowanceMinor, seg.payableUnits, seg.denominatorUnits);
    special += prorateComponentMinor(seg.specialAllowanceMinor, seg.payableUnits, seg.denominatorUnits);

    for (const extra of seg.otherAllowances ?? []) {
      const val = extra.proratedByAttendance
        ? prorateComponentMinor(extra.monthlyAmountMinor, seg.payableUnits, seg.denominatorUnits)
        : extra.monthlyAmountMinor;
      const prev = customMap.get(extra.code) ?? {
        name: extra.name,
        amount: 0n,
        prorated: extra.proratedByAttendance,
      };
      customMap.set(extra.code, {
        name: extra.name,
        amount: prev.amount + val,
        prorated: extra.proratedByAttendance,
      });
    }
  }

  const lines: CalculatedEarningLine[] = [];
  if (basic > 0n) lines.push({ code: "BASIC", name: "Basic Salary", amountMinor: basic, isProrated: true });
  if (hra > 0n) lines.push({ code: "HRA", name: "House Rent Allowance", amountMinor: hra, isProrated: true });
  if (ta > 0n) lines.push({ code: "TA", name: "Travel Allowance", amountMinor: ta, isProrated: true });
  if (special > 0n) lines.push({ code: "SPECIAL", name: "Special Allowance", amountMinor: special, isProrated: true });
  for (const [code, val] of customMap.entries()) {
    if (val.amount > 0n) {
      lines.push({ code, name: val.name, amountMinor: val.amount, isProrated: val.prorated });
    }
  }

  const variableEarnings: Array<[string, string, bigint | undefined]> = [
    ["OVERTIME", "Approved Overtime", input.overtimeMinor],
    ["INCENTIVE", "Approved Incentives", input.incentivesMinor],
    ["BONUS", "Approved Bonus", input.bonusMinor],
    ["ARREARS", "Salary Arrears", input.arrearsMinor],
    ["REIMBURSEMENT", "Authorized Reimbursements", input.reimbursementMinor],
  ];
  for (const [code, name, amt] of variableEarnings) {
    if (amt && amt > 0n) {
      lines.push({ code, name, amountMinor: amt, isProrated: false });
    }
  }

  const grossEarningsMinor = lines.reduce((sum, l) => sum + l.amountMinor, 0n);
  return { lines, grossEarningsMinor };
}
