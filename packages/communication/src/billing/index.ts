import type { CommChannelType, CommPurpose } from "../types/index.js";

export interface ChannelCostEstimateInput {
  channel: CommChannelType;
  purpose: CommPurpose;
  recipientCount: number;
  whatsappCategory?: "UTILITY" | "AUTHENTICATION" | "MARKETING";
}

export function estimateUnitCostMinor(input: Omit<ChannelCostEstimateInput, "recipientCount">): number {
  switch (input.channel) {
    case "IN_APP":
    case "WEB_PUSH":
    case "MOBILE_PUSH":
      return 0;
    case "EMAIL":
      return 1; // 0.01 INR reference internal relay estimate
    case "SMS":
      return 25; // 0.25 INR minor units
    case "WHATSAPP":
      if (input.whatsappCategory === "MARKETING" || input.purpose === "PROMOTIONAL") {
        return 125; // 1.25 INR
      }
      if (input.whatsappCategory === "AUTHENTICATION") {
        return 50;
      }
      return 85; // 0.85 INR utility template
  }
}

export function estimateBatchCostMinor(input: ChannelCostEstimateInput): {
  unitCostMinor: number;
  totalEstimatedMinor: number;
  currency: "INR";
  disclaimer: string;
} {
  const unitCostMinor = estimateUnitCostMinor(input);
  const totalEstimatedMinor = unitCostMinor * Math.max(0, input.recipientCount);
  return {
    unitCostMinor,
    totalEstimatedMinor,
    currency: "INR",
    disclaimer:
      "Estimated cost uses minor currency units (paise) based on configured channel estimates; actual provider invoices govern.",
  };
}

export interface BudgetStateSnapshot {
  monthlyBudgetMinor: bigint;
  spentMinor: bigint;
  reservedMinor: bigint;
  dailyLimit: number;
  dailySentCount: number;
}

export function tryReserveCommunicationBudget(input: {
  budget: BudgetStateSnapshot;
  requestedUnits: number;
  requestedCostMinor: bigint;
  isEmergency: boolean;
}): {
  approved: boolean;
  nextSpentOrReserved: { reservedMinor: bigint; dailySentCount: number };
  reason: string;
} {
  if (input.requestedUnits <= 0) {
    return {
      approved: true,
      nextSpentOrReserved: {
        reservedMinor: input.budget.reservedMinor,
        dailySentCount: input.budget.dailySentCount,
      },
      reason: "No units requested.",
    };
  }

  if (input.isEmergency) {
    return {
      approved: true,
      nextSpentOrReserved: {
        reservedMinor: input.budget.reservedMinor + input.requestedCostMinor,
        dailySentCount: input.budget.dailySentCount + input.requestedUnits,
      },
      reason: "Emergency priority dispatch bypassed non-emergency budget throttling.",
    };
  }

  if (input.budget.dailySentCount + input.requestedUnits > input.budget.dailyLimit) {
    return {
      approved: false,
      nextSpentOrReserved: {
        reservedMinor: input.budget.reservedMinor,
        dailySentCount: input.budget.dailySentCount,
      },
      reason: `Daily sending limit exceeded (${input.budget.dailySentCount}/${input.budget.dailyLimit}).`,
    };
  }

  const projected = input.budget.spentMinor + input.budget.reservedMinor + input.requestedCostMinor;
  if (projected > input.budget.monthlyBudgetMinor) {
    return {
      approved: false,
      nextSpentOrReserved: {
        reservedMinor: input.budget.reservedMinor,
        dailySentCount: input.budget.dailySentCount,
      },
      reason: `Monthly communication budget exhausted (projected ${projected.toString()} > cap ${input.budget.monthlyBudgetMinor.toString()} minor units).`,
    };
  }

  return {
    approved: true,
    nextSpentOrReserved: {
      reservedMinor: input.budget.reservedMinor + input.requestedCostMinor,
      dailySentCount: input.budget.dailySentCount + input.requestedUnits,
    },
    reason: "Budget and daily rate limit reserved atomically.",
  };
}
