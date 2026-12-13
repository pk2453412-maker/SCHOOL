import type { ChequeLifecycleStatus, FeePaymentMethod, FeePaymentStatus } from "../types/index";
import { maxBigInt, minBigInt, sumMinor } from "../money";

export interface AllocationTarget {
  invoiceId: string;
  feeCategoryId?: string | null;
  outstandingMinor: bigint;
  requestedAmountMinor?: bigint;
}

export interface AllocationLineResult {
  invoiceId: string;
  feeCategoryId: string | null;
  allocatedMinor: bigint;
  remainingInvoiceOutstandingMinor: bigint;
}

export interface PaymentAllocationResult {
  allocations: AllocationLineResult[];
  totalAllocatedMinor: bigint;
  unappliedCreditMinor: bigint;
}

export function allocatePayment(input: {
  paymentAmountMinor: bigint;
  targets: readonly AllocationTarget[];
}): PaymentAllocationResult {
  if (input.paymentAmountMinor <= 0n) {
    throw new RangeError("Payment amount must be greater than zero");
  }
  let remainingPayment = input.paymentAmountMinor;
  const allocations: AllocationLineResult[] = [];

  for (const target of input.targets) {
    if (remainingPayment === 0n) break;
    if (target.outstandingMinor <= 0n) continue;

    const requested = target.requestedAmountMinor ?? target.outstandingMinor;
    if (requested < 0n) {
      throw new RangeError(`Requested allocation cannot be negative for invoice ${target.invoiceId}`);
    }
    const maxForTarget = minBigInt(target.outstandingMinor, requested);
    const alloc = minBigInt(remainingPayment, maxForTarget);

    if (alloc > 0n) {
      allocations.push({
        invoiceId: target.invoiceId,
        feeCategoryId: target.feeCategoryId ?? null,
        allocatedMinor: alloc,
        remainingInvoiceOutstandingMinor: maxBigInt(0n, target.outstandingMinor - alloc),
      });
      remainingPayment -= alloc;
    }
  }

  return {
    allocations,
    totalAllocatedMinor: input.paymentAmountMinor - remainingPayment,
    unappliedCreditMinor: remainingPayment,
  };
}

export function sumAllocations(allocations: readonly { amountMinor: bigint }[]): bigint {
  return sumMinor(allocations.map((a) => a.amountMinor));
}

export function assertAllocationWithinBalance(input: {
  requestedTotalMinor: bigint;
  paymentAmountMinor: bigint;
  invoiceOutstandingMinor: bigint;
}): void {
  if (input.requestedTotalMinor <= 0n) {
    throw new RangeError("Allocation amount must be positive");
  }
  if (input.requestedTotalMinor > input.paymentAmountMinor) {
    throw new Error("Total allocations cannot exceed eligible payment amount");
  }
  if (input.requestedTotalMinor > input.invoiceOutstandingMinor) {
    throw new Error("Allocation cannot exceed invoice payable balance without an approved advance credit workflow");
  }
}

export function resolveInitialPaymentStates(input: {
  method: FeePaymentMethod;
  chequeNumber?: string | null;
  instantVerifiedByAuthorizedCollector?: boolean;
}): {
  status: FeePaymentStatus;
  chequeStatus: ChequeLifecycleStatus;
} {
  if (input.method === "CHEQUE") {
    return { status: "PENDING_VERIFICATION", chequeStatus: "RECEIVED" };
  }
  if ((input.method === "UPI" || input.method === "BANK_TRANSFER") && !input.instantVerifiedByAuthorizedCollector) {
    return { status: "PENDING_VERIFICATION", chequeStatus: "NONE" };
  }
  if (input.method === "CARD") {
    return { status: "PENDING_VERIFICATION", chequeStatus: "NONE" };
  }
  return {
    status: input.instantVerifiedByAuthorizedCollector ? "VERIFIED" : "PENDING_VERIFICATION",
    chequeStatus: "NONE",
  };
}

export function assertCanTransitionChequeStatus(
  from: ChequeLifecycleStatus,
  to: ChequeLifecycleStatus,
): void {
  const allowed: Record<ChequeLifecycleStatus, readonly ChequeLifecycleStatus[]> = {
    NONE: [],
    RECEIVED: ["DEPOSITED", "CANCELLED"],
    DEPOSITED: ["CLEARED", "RETURNED", "CANCELLED"],
    CLEARED: ["RETURNED"],
    RETURNED: [],
    CANCELLED: [],
  };
  if (!allowed[from].includes(to)) {
    throw new Error(`Invalid cheque lifecycle transition: ${from} -> ${to}`);
  }
}
