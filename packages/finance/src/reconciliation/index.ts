import { createHash } from "node:crypto";
import { absBigInt } from "../money";

export interface BankStatementLineInput {
  transactionDateIso: string;
  description: string;
  referenceNumber: string | null;
  debitMinor: bigint;
  creditMinor: bigint;
  runningBalanceMinor: bigint | null;
}

export interface BankLedgerCandidate {
  id: string;
  sourceType: "JOURNAL_LINE" | "FEE_PAYMENT" | "EXPENSE" | "VENDOR_PAYMENT" | "BANK_TRANSFER";
  dateIso: string;
  reference: string | null;
  direction: "INFLOW" | "OUTFLOW";
  amountMinor: bigint;
}

export interface ReconciliationSuggestion {
  statementTransactionId: string;
  candidateIds: string[];
  candidateType: "EXACT_SINGLE" | "DATE_AMOUNT_SINGLE" | "GROUPED_SUM";
  confidence: "HIGH" | "MEDIUM" | "REVIEW_REQUIRED";
  requiresManualConfirmation: boolean;
}

export function hashBankStatementLine(line: {
  bankAccountId: string;
  transactionDateIso: string;
  description: string;
  referenceNumber: string | null;
  debitMinor: bigint;
  creditMinor: bigint;
}): string {
  const payload = [
    line.bankAccountId,
    line.transactionDateIso.slice(0, 10),
    line.referenceNumber?.trim() ?? "",
    line.description.trim().toLowerCase(),
    line.debitMinor.toString(),
    line.creditMinor.toString(),
  ].join("|");
  return createHash("sha256").update(payload).digest("hex");
}

function daysBetween(isoA: string, isoB: string): number {
  const a = Date.parse(`${isoA.slice(0, 10)}T00:00:00Z`);
  const b = Date.parse(`${isoB.slice(0, 10)}T00:00:00Z`);
  return Math.abs(Math.round((a - b) / 86_400_000));
}

export function suggestBankReconciliationMatches(input: {
  statementLines: readonly {
    id: string;
    transactionDateIso: string;
    referenceNumber: string | null;
    debitMinor: bigint;
    creditMinor: bigint;
    isMatched: boolean;
  }[];
  candidates: readonly BankLedgerCandidate[];
}): ReconciliationSuggestion[] {
  const suggestions: ReconciliationSuggestion[] = [];

  for (const stLine of input.statementLines) {
    if (stLine.isMatched) continue;
    const isInflow = stLine.creditMinor > 0n;
    const direction: "INFLOW" | "OUTFLOW" = isInflow ? "INFLOW" : "OUTFLOW";
    const amount = isInflow ? stLine.creditMinor : stLine.debitMinor;
    if (amount <= 0n) continue;

    const refLower = stLine.referenceNumber?.trim().toLowerCase() ?? "";
    const exactMatch = input.candidates.find(
      (c) =>
        c.direction === direction &&
        c.amountMinor === amount &&
        refLower &&
        c.reference?.trim().toLowerCase() === refLower &&
        daysBetween(c.dateIso, stLine.transactionDateIso) <= 5,
    );

    if (exactMatch) {
      suggestions.push({
        statementTransactionId: stLine.id,
        candidateIds: [exactMatch.id],
        candidateType: "EXACT_SINGLE",
        confidence: "HIGH",
        requiresManualConfirmation: true,
      });
      continue;
    }

    const sameAmountCandidates = input.candidates.filter(
      (c) =>
        c.direction === direction &&
        absBigInt(c.amountMinor - amount) === 0n &&
        daysBetween(c.dateIso, stLine.transactionDateIso) <= 7,
    );
    if (sameAmountCandidates.length === 1) {
      suggestions.push({
        statementTransactionId: stLine.id,
        candidateIds: [sameAmountCandidates[0]!.id],
        candidateType: "DATE_AMOUNT_SINGLE",
        confidence: "MEDIUM",
        requiresManualConfirmation: true,
      });
      continue;
    }

    // Grouped deposit suggestion (2-4 same-day/window items summing to exact bank deposit)
    const nearby = input.candidates.filter(
      (c) =>
        c.direction === direction &&
        c.amountMinor > 0n &&
        c.amountMinor < amount &&
        daysBetween(c.dateIso, stLine.transactionDateIso) <= 3,
    );
    let foundGroup: string[] | null = null;
    outer: for (let i = 0; i < nearby.length; i += 1) {
      for (let j = i + 1; j < nearby.length; j += 1) {
        if (nearby[i]!.amountMinor + nearby[j]!.amountMinor === amount) {
          foundGroup = [nearby[i]!.id, nearby[j]!.id];
          break outer;
        }
      }
    }
    if (foundGroup) {
      suggestions.push({
        statementTransactionId: stLine.id,
        candidateIds: foundGroup,
        candidateType: "GROUPED_SUM",
        confidence: "REVIEW_REQUIRED",
        requiresManualConfirmation: true,
      });
    }
  }

  return suggestions;
}
