# Configurable Grading Engine

## Grading Scales & Thresholds
- Schools configure unlimited versioned `GradingScale` and `GradeBand` rows with percentage bounds, `maxExclusive`, optional numeric `gradePoint`, and per-band `isPassing`.
- `validateGradingScaleBands` prevents overlapping ranges or accidental gaps before persistence.
- Supports compulsory vs elective passing criteria, minimum theory/practical/internal component thresholds, and explicit `INCOMPLETE`, `ABSENT`, `COMPARTMENT`, `PASS`, `FAIL`, and `WITHHELD` states.
