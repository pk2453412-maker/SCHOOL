import type { SupplementarySelectionPolicy } from "../types/index";

/** Resolves accepted final subject score between original attempt and supplementary/improvement attempt per configured policy. */
export function resolveSupplementaryAttemptScore(input: {
  originalMarks: number;
  supplementaryMarks: number | null;
  policy: SupplementarySelectionPolicy;
  originalPassed: boolean;
}): { selectedMarks: number; source: "ORIGINAL" | "SUPPLEMENTARY" } {
  if (input.supplementaryMarks === null) {
    return { selectedMarks: input.originalMarks, source: "ORIGINAL" };
  }
  if (input.policy === "LATEST_ATTEMPT" || input.policy === "REPLACE_SUBJECT") {
    return { selectedMarks: input.supplementaryMarks, source: "SUPPLEMENTARY" };
  }
  // HIGHEST_VALID
  if (input.supplementaryMarks >= input.originalMarks) {
    return { selectedMarks: input.supplementaryMarks, source: "SUPPLEMENTARY" };
  }
  return { selectedMarks: input.originalMarks, source: "ORIGINAL" };
}
