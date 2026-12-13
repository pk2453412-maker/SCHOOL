/** Enforces exact result version hash binding and separation before result approval. */
export function assertResultVersionApprovable(input: {
  resultStatus: string;
  versionHash: string;
  expectedHash?: string | null;
  unresolvedIncompleteSubmissionsCount: number;
}): void {
  if (input.expectedHash && input.expectedHash !== input.versionHash) {
    throw new Error("Result version hash mismatch: results changed since review and require recalculation");
  }
  if (input.unresolvedIncompleteSubmissionsCount > 0) {
    throw new Error("Cannot finalize result approval while unapproved or incomplete marks submissions remain");
  }
  if (input.resultStatus === "PUBLISHED") {
    throw new Error("Published result versions are immutable");
  }
}
