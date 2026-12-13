export function toHundredths(marks: number): number {
  if (!Number.isFinite(marks)) {
    throw new Error("Marks must be a finite number.");
  }
  return Math.round(marks * 100);
}

export function fromHundredths(hundredths: number): number {
  return Number((hundredths / 100).toFixed(2));
}

export function validateRubricTotals(input: {
  totalMaxMarks: number;
  criteria: ReadonlyArray<{ title: string; maxMarks: number }>;
}): { valid: boolean; sumHundredths: number; expectedHundredths: number } {
  const expectedHundredths = toHundredths(input.totalMaxMarks);
  const sumHundredths = input.criteria.reduce((sum, c) => sum + toHundredths(c.maxMarks), 0);
  return {
    valid: sumHundredths === expectedHundredths && expectedHundredths > 0,
    sumHundredths,
    expectedHundredths,
  };
}

export function computeRubricTotalMarksHundredths(
  criterionScores: ReadonlyArray<{ criterionId: string; maxMarks: number; marks: number }>,
): number {
  let total = 0;
  for (const item of criterionScores) {
    const score = toHundredths(item.marks);
    const cap = toHundredths(item.maxMarks);
    if (score < 0 || score > cap) {
      throw new Error(`Criterion score ${item.marks} is outside valid bounds [0, ${item.maxMarks}].`);
    }
    total += score;
  }
  return total;
}
