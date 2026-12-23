# Phase 13 Calculation, Grading & Parity Verification

All grading and result calculations share the single deterministic integer-hundredths engine in `packages/examinations/src/calculations/index.ts` and `packages/examinations/src/controller-phase13.ts`.

## Verified Mathematical Rules (55 Independent Scenarios)
- **Boundary Precision**: Full marks (`100%`), zero (`0%`), custom 33% passing threshold (`33%` pass vs `32%` fail), default 40% scale (`40.00%` D vs `39.99%` F).
- **Decimal & Rounding Consistency**: Exact BigInt hundredths (`toScaledHundredths` / `applyRoundingRatio`) across `FLOOR`, `CEIL`, and `HALF_UP` without IEEE-754 drift.
- **Component & Weighting Integrity**: Separate theory + practical passing checks (`requiresComponentPass`), weighted component score (`calculateComponentWeightedScore`) summing weights to `10000` bps cleanly, and weighted term normalization (`calculateWeightedTermPercentage`).
- **Special Conditions**:
  - Missing marks (`null` / `NOT_MARKED`) remain `INCOMPLETE` — never silently converted to `0`.
  - `EXEMPTED` / `DEFERRED` subjects are excluded from both numerator and denominator.
  - `absentScoredZeroPolicy` governs whether absent attempts remain `ABSENT` / `INCOMPLETE` or score `0`.
  - Non-compulsory optional subject failures do not block overall pass; `Best-of-N` (`calculateBestOfNSubjects`) retains compulsory subjects + highest optional scores.
  - Bounded grace marks (`validateGraceMarksApplication`) enforce reason length, per-subject cap, and `<= maxMarks`.
  - Standard competition (`1, 1, 3`) and dense (`1, 1, 2`) ranks exclude `INCOMPLETE` / `FAIL`.
  - Rechecking revision deterministically alters SHA-256 `resultHash`.
  - Question paper internal OR choices (`validateQuestionPaperDesign`) never sum both alternatives into maximum attainable marks.
