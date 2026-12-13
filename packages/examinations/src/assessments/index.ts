export interface ComponentValidationSpec {
  code: string;
  name: string;
  maxMarks: number;
  passingMarks?: number | null;
  weightBps: number;
}

/**
 * Validates that subject assessment components are distinct, positive,
 * reconcile against subject maxMarks (for additive schemes), and enforce valid pass thresholds.
 */
export function validateSubjectAssessmentComponents(input: {
  subjectCode: string;
  subjectMaxMarks: number;
  subjectPassingMarks: number;
  components: readonly ComponentValidationSpec[];
  weightedComponentMode?: boolean;
}): void {
  if (input.subjectMaxMarks <= 0) {
    throw new RangeError(`Subject ${input.subjectCode} maxMarks must be positive`);
  }
  if (input.subjectPassingMarks < 0 || input.subjectPassingMarks > input.subjectMaxMarks) {
    throw new RangeError(`Subject ${input.subjectCode} passingMarks must fall within [0, ${input.subjectMaxMarks}]`);
  }
  if (input.components.length === 0) {
    throw new Error(`Subject ${input.subjectCode} requires at least one assessment component`);
  }

  const seenCodes = new Set<string>();
  let additiveMax = 0;
  let weightSum = 0;

  for (const c of input.components) {
    const normCode = c.code.trim().toUpperCase();
    if (seenCodes.has(normCode)) {
      throw new Error(`Duplicate assessment component ${normCode} on subject ${input.subjectCode} would double-count marks`);
    }
    seenCodes.add(normCode);
    if (c.maxMarks <= 0) {
      throw new RangeError(`Component ${normCode} maxMarks must be positive`);
    }
    if (c.passingMarks !== null && c.passingMarks !== undefined && (c.passingMarks < 0 || c.passingMarks > c.maxMarks)) {
      throw new RangeError(`Component ${normCode} passingMarks cannot exceed maxMarks ${c.maxMarks}`);
    }
    additiveMax += Math.round(c.maxMarks * 100);
    weightSum += c.weightBps;
  }

  if (input.weightedComponentMode) {
    if (weightSum !== 10_000) {
      throw new Error(`Weighted assessment components for ${input.subjectCode} must sum to 10000 bps (100%), got ${weightSum}`);
    }
  } else {
    const expectedScaled = Math.round(input.subjectMaxMarks * 100);
    if (Math.abs(additiveMax - expectedScaled) > 1) {
      throw new Error(
        `Component max marks sum (${additiveMax / 100}) does not reconcile with subject ${input.subjectCode} maximum marks (${input.subjectMaxMarks})`,
      );
    }
  }
}
