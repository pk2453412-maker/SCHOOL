import type { GradeBandDefinition } from "../types/index";

/**
 * Validates that a school-configured grading scale has non-overlapping bands covering valid scores.
 */
export function validateGradingScaleBands(bands: readonly GradeBandDefinition[]): void {
  if (bands.length < 2) {
    throw new Error("A grading scale must configure at least two grade bands");
  }
  for (const band of bands) {
    if (
      !Number.isFinite(band.minScore) ||
      !Number.isFinite(band.maxScore) ||
      band.minScore < 0 ||
      band.maxScore > 100
    ) {
      throw new RangeError(`Grade band ${band.gradeLabel} must use finite percentage bounds between 0 and 100`);
    }
  }
  const sorted = [...bands].sort((a, b) => a.minScore - b.minScore);
  for (let i = 0; i < sorted.length; i += 1) {
    const curr = sorted[i]!;
    if (curr.maxScore < curr.minScore) {
      throw new RangeError(`Grade band ${curr.gradeLabel} maxScore (${curr.maxScore}) cannot be less than minScore (${curr.minScore})`);
    }
    if (i > 0) {
      const prev = sorted[i - 1]!;
      const overlap = prev.maxExclusive ? prev.maxScore > curr.minScore : prev.maxScore >= curr.minScore;
      if (overlap) {
        throw new Error(`Overlapping grade bands detected between ${prev.gradeLabel} and ${curr.gradeLabel}`);
      }
      if (prev.maxScore < curr.minScore) {
        throw new Error(`Unintended gap detected between ${prev.gradeLabel} (${prev.maxScore}) and ${curr.gradeLabel} (${curr.minScore})`);
      }
    }
  }
  if (sorted[0]!.minScore !== 0 || sorted[sorted.length - 1]!.maxScore !== 100) {
    throw new Error("Grading scale bands must cover the full percentage range from 0 to 100");
  }
}

/** Resolves the matching GradeBand for a percentage score in [0, 100]. */
export function resolveGradeForPercentage(
  percentage: number,
  bands: readonly GradeBandDefinition[],
): GradeBandDefinition | null {
  const ordered = [...bands].sort((a, b) => b.minScore - a.minScore);
  for (const band of ordered) {
    const meetsMin = percentage >= band.minScore;
    const meetsMax = band.maxExclusive
      ? percentage < band.maxScore || (band.maxScore === 100 && percentage === 100)
      : percentage <= band.maxScore;
    if (meetsMin && meetsMax) {
      return band;
    }
  }
  return null;
}

export const PERCENTAGE_STANDARD_DEFAULT_BANDS: readonly GradeBandDefinition[] = [
  { gradeLabel: "A+", minScore: 90, maxScore: 100, maxExclusive: false, gradePoint: 10, description: "Outstanding", isPassing: true, displayOrder: 1 },
  { gradeLabel: "A", minScore: 80, maxScore: 90, maxExclusive: true, gradePoint: 9, description: "Excellent", isPassing: true, displayOrder: 2 },
  { gradeLabel: "B+", minScore: 70, maxScore: 80, maxExclusive: true, gradePoint: 8, description: "Very Good", isPassing: true, displayOrder: 3 },
  { gradeLabel: "B", minScore: 60, maxScore: 70, maxExclusive: true, gradePoint: 7, description: "Good", isPassing: true, displayOrder: 4 },
  { gradeLabel: "C", minScore: 50, maxScore: 60, maxExclusive: true, gradePoint: 6, description: "Above Average", isPassing: true, displayOrder: 5 },
  { gradeLabel: "D", minScore: 40, maxScore: 50, maxExclusive: true, gradePoint: 4, description: "Pass", isPassing: true, displayOrder: 6 },
  { gradeLabel: "F", minScore: 0, maxScore: 40, maxExclusive: true, gradePoint: 0, description: "Needs Improvement", isPassing: false, displayOrder: 7 },
];
