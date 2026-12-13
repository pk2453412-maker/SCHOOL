export interface TermValidationInput {
  code: string;
  name: string;
  startDate: Date;
  endDate: Date;
  sessionStartDate: Date;
  sessionEndDate: Date;
  resultWeightBps: number;
}

/** Validates that a configured academic term lies cleanly inside the active session date range. */
export function validateAcademicTermWindow(input: TermValidationInput): void {
  if (!input.code.trim() || !input.name.trim()) {
    throw new Error("Academic term code and name are required");
  }
  if (input.endDate.getTime() < input.startDate.getTime()) {
    throw new RangeError("Term end date must not precede term start date");
  }
  if (
    input.startDate.getTime() < input.sessionStartDate.getTime() ||
    input.endDate.getTime() > input.sessionEndDate.getTime()
  ) {
    throw new RangeError("Academic term dates must remain inside academic session boundaries");
  }
  if (input.resultWeightBps < 0 || input.resultWeightBps > 10_000) {
    throw new RangeError("Term result weight must be between 0 and 10000 basis points");
  }
}

/** Verifies that weighted assessment terms intended for annual aggregation total 10000 bps (100%). */
export function assertReconciledTermWeights(
  terms: ReadonlyArray<{ code: string; resultWeightBps: number; includedInAnnual: boolean }>,
): void {
  const included = terms.filter((t) => t.includedInAnnual);
  if (included.length === 0) return;
  const total = included.reduce((s, t) => s + t.resultWeightBps, 0);
  if (total !== 10_000) {
    throw new Error(`Weighted term percentages must sum to 100% (10000 bps), got ${total} bps`);
  }
}
