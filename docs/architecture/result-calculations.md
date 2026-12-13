# Deterministic Result Calculation Engine

## Precision Arithmetic
- All calculations execute server-side in integer scaled hundredths (`BigInt` scaling by `100`) and basis points (`10,000` bps = `100%`) using explicit rounding modes (`HALF_UP`, `FLOOR`, `CEIL`).
- `calculateWeightedTermPercentage` normalizes each term/assessment against its own maximum marks before multiplying by term weights.
- Missing compulsory components mark a subject `INCOMPLETE` rather than silently failing or coercing empty cells to zero.
- GPA/CGPA is strictly opt-in per school (`policyVersion.gpaEnabled`) and never applies unconfigured conversion multipliers such as `* 9.5`.
- Optional class ranking (`assignOptionalClassRanks`) ranks eligible `PASS` students only when enabled and excludes `INCOMPLETE` / `WITHHELD` records.
