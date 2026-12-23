# Phase 13 End-to-End Workflow Verification Matrix (W01–W55)

| Workflow Range | Covered Scenarios | Automated Verification |
| --- | --- | --- |
| W01–W15 | Examination creation, lifecycle states, timetable auto-draft & conflicts, eligibility, non-destructive roll numbers, room capacity shortfall detection, visual hall seat moves, invigilator leave/timetable/slot replacement | `tests/phase13-e2e-workflows.test.tsx`, `tests/controller-phase13.test.ts` |
| W16–W30 | Question bank EN/HI/math, Set A/B/C/D paper builder with OR choices, blueprint chapter gap analysis, material change resetting approvals, Admit Card QR verification (all 8 states including offline non-blocking fallback), confidential incidents without auto-penalty | `tests/phase13-e2e-workflows.test.tsx`, `tests/controller-phase13.test.ts` |
| W31–W45 | Mobile numeric marks entry, blank != zero enforcement, CSV preview/import validation, verification inbox, locked marks guard, bounded grace moderation, grading boundaries, calculation parity (55 scenarios) | `tests/calculation-scenarios-50.test.ts`, `tests/phase13-e2e-workflows.test.tsx` |
| W46–W55 | Publication blocker checklist, multi-level approval, scheduled publication cancellation, report card templates/generation, rechecking hash tracking, supplementary policies, advisory promotions, notices, CSV injection neutralization, offline draft safety | `tests/phase13-exam-workspace.test.tsx`, `tests/qa/phase13-exam-permissions.test.ts` |
