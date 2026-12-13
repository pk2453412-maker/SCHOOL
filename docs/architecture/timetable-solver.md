# Self-Hosted Automatic Timetable Constraint Solver

`@arclivo/academics/solver` (`solveTimetableSchedule`) implements an in-process deterministic constraint satisfaction solver requiring zero paid external APIs:

1. **Deterministic Seeded Search**: `mulberry32(seed)` ensures reproducible schedules across identical inputs and seeds.
2. **Pre-Solve Feasibility Analysis (`analyzeTimetableFeasibility`)**: Checks locked-entry integrity, open teaching slot availability, section capacity totals, teacher contractual workload caps, teacher hard unavailability windows, double-period block availability, and required room types. Proven impossible configurations return `INFEASIBLE` with structured `bottlenecks[]` instead of silently relaxing hard rules.
3. **MRV + Forward Checking Search**: Selects highest-constrained variables first, prunes invalid domains early, supports `consecutivePeriodsRequired > 1` lab blocks, enforces teacher daily/consecutive caps and cross-branch travel gaps, preserves all `lockedEntries`, and bounds runtime via `maxDurationMs`, `maxIterations`, and cooperative cancellation (`shouldCancel`), emitting `TIMED_OUT`, `PARTIAL`, or `CANCELLED` states cleanly.
