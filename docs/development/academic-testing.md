# Academic & Timetable Testing Guide

Run all Phase 19 solver, service, isolation, and UI suites offline via:

```powershell
.\packages\website-builder\node_modules\.bin\tsc.cmd --noEmit -p packages/academics/tsconfig.json
.\packages\website-builder\node_modules\.bin\vitest.cmd run --config packages/website-builder/vitest.phase19.config.ts
```

## Covered Verification Scopes
- `packages/academics/tests/academics-core.test.ts`: Deterministic seeded solver, locked slot preservation, double lab blocks, break exclusion, proven `INFEASIBLE` bottlenecks, cancellation, teaching-group collisions, cross-branch travel buffer validation, substitute ranking, workload aggregation, CSV/XLSX formula protection, real `%PDF-` snapshot checksums, and BullMQ strict schema validation.
- `tests/phase19/phase19-structure-and-locks.test.ts`: Locked academic session blocking, row-locked capacity allocation, subject-group incompatibility enforcement, overlapping slot rejection, and zero enrollment leaks during session configuration copy.
- `tests/phase19/phase19-faculty-workload-and-rbac.test.ts`: Inactive teacher rejection, non-RBAC class teacher assignment, branch boundary enforcement, PLANNED module retention, and safe CSV staging.
- `tests/phase19/phase19-timetable-lifecycle.test.ts`: Optimistic concurrency locking, immutable published version guards, hard-conflict publication rejection, private PDF persistence, date overrides preserving base entries, and substitute availability blocking.
- `tests/phase19/phase19-ui-and-navigation.test.tsx`: Accessible `TimetableBuilder` keyboard move/undo/redo & publication block states, `ClassProfile` future-phase placeholders, `SubstituteTeacherSelector` blocking, and `DevAcademicsPlayground` multi-school preset verification.
- `packages/database/src/academics-isolation.test.ts`: Live PostgreSQL RLS multi-school verification (`TENANT_TEST_DATABASE_URL` required).
