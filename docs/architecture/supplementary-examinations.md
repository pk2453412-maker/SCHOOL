# Supplementary & Improvement Examinations Architecture

## Attempt Preservation & Policy Evaluation
- Original attempts (`ExamAttemptKind.REGULAR`) remain permanently linked in `StudentExaminationAttempt`.
- Supplementary (`SUPPLEMENTARY`) and improvement (`IMPROVEMENT`) runs link via `SupplementaryExamination` with configurable `selectionPolicy`:
  - `HIGHEST_VALID`
  - `LATEST_ATTEMPT`
  - `REPLACE_SUBJECT`
- Re-calculates revised results strictly via reviewed `ResultVersion` workflows.
