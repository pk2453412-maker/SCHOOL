import { sumMinor } from "../money";

export interface InstallmentPlanItem {
  sequenceNumber: number;
  label: string;
  dueDateIso: string;
  graceDays: number;
  lateFeeEligible: boolean;
  amountMinor: bigint;
  feeCategoryIds: string[];
}

export interface InstallmentTemplateSlice {
  label: string;
  percentageBps: number; // e.g., 2500 = 25.00%
  dueDateIso: string;
  graceDays?: number;
  lateFeeEligible?: boolean;
  feeCategoryIds?: string[];
}

export function splitInstallments(
  totalMinor: bigint,
  weights: readonly bigint[],
): bigint[] {
  if (totalMinor < 0n) throw new RangeError("Total cannot be negative");
  if (weights.length === 0) throw new RangeError("At least one installment weight is required");
  const totalWeight = sumMinor(weights);
  if (totalWeight <= 0n) throw new RangeError("Sum of weights must be positive");

  const result: bigint[] = [];
  let allocated = 0n;
  for (let i = 0; i < weights.length; i += 1) {
    if (i === weights.length - 1) {
      result.push(totalMinor - allocated);
    } else {
      const part = (totalMinor * weights[i]!) / totalWeight;
      result.push(part);
      allocated += part;
    }
  }
  return result;
}

export function splitEqually(totalMinor: bigint, count: number): bigint[] {
  if (!Number.isInteger(count) || count <= 0) {
    throw new RangeError("Count must be a positive integer");
  }
  return splitInstallments(totalMinor, Array.from({ length: count }, () => 1n));
}

export function generateInstallmentSchedule(input: {
  totalMinor: bigint;
  slices: readonly InstallmentTemplateSlice[];
}): InstallmentPlanItem[] {
  if (input.slices.length === 0) {
    throw new RangeError("Installment schedule requires at least one installment slice");
  }
  const weights = input.slices.map((s) => {
    if (!Number.isInteger(s.percentageBps) || s.percentageBps <= 0) {
      throw new RangeError(`Installment slice ${s.label} must have positive percentageBps`);
    }
    return BigInt(s.percentageBps);
  });
  const totalBps = weights.reduce((a, b) => a + b, 0n);
  if (totalBps !== 10_000n) {
    throw new RangeError(`Installment plan weights must equal 10000 bps (100.00%); received ${totalBps}`);
  }
  const amounts = splitInstallments(input.totalMinor, weights);
  return input.slices.map((slice, idx) => ({
    sequenceNumber: idx + 1,
    label: slice.label,
    dueDateIso: slice.dueDateIso,
    graceDays: slice.graceDays ?? 7,
    lateFeeEligible: slice.lateFeeEligible ?? true,
    amountMinor: amounts[idx]!,
    feeCategoryIds: slice.feeCategoryIds ?? [],
  }));
}

export function validateInstallmentsReconcile(
  assignedTotalMinor: bigint,
  installments: readonly { amountMinor: bigint }[],
): { reconciles: boolean; differenceMinor: bigint } {
  const sum = sumMinor(installments.map((i) => i.amountMinor));
  const differenceMinor = sum - assignedTotalMinor;
  return { reconciles: differenceMinor === 0n, differenceMinor };
}

export function buildPresetInstallmentDates(input: {
  frequency: "MONTHLY" | "QUARTERLY" | "HALF_YEARLY" | "ANNUAL" | "ONE_TIME";
  startDateIso: string;
  dueDayOfMonth?: number;
}): Array<{ label: string; dueDateIso: string; percentageBps: number }> {
  const start = new Date(`${input.startDateIso.slice(0, 10)}T00:00:00.000Z`);
  if (Number.isNaN(start.getTime())) throw new RangeError("Invalid installment startDateIso");
  const dueDay = Math.min(28, Math.max(1, input.dueDayOfMonth ?? 10));

  const count =
    input.frequency === "ONE_TIME" || input.frequency === "ANNUAL"
      ? 1
      : input.frequency === "HALF_YEARLY"
        ? 2
        : input.frequency === "QUARTERLY"
          ? 4
          : 12;
  const monthStep = 12 / count;

  const baseBps = Math.floor(10_000 / count);
  const remainderBps = 10_000 - baseBps * count;

  return Array.from({ length: count }, (_, idx) => {
    const dt = new Date(Date.UTC(start.getUTCFullYear(), start.getUTCMonth() + idx * monthStep, dueDay));
    const bps = idx === count - 1 ? baseBps + remainderBps : baseBps;
    const labelPrefix =
      count === 1
        ? input.frequency === "ONE_TIME"
          ? "One-Time Charge"
          : "Annual Fee"
        : count === 2
          ? `Term ${idx + 1}`
          : count === 4
            ? `Quarter ${idx + 1}`
            : dt.toLocaleString("en-US", { month: "short", year: "numeric", timeZone: "UTC" });
    return {
      label: labelPrefix,
      dueDateIso: dt.toISOString().slice(0, 10),
      percentageBps: bps,
    };
  });
}
