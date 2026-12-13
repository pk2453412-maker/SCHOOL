# Examination Seating & Hall Management Architecture

## Hall Capacity & Seating Allocation
- Reuses Phase 19 `Classroom` master data extended via `ExaminationRoom` (`examCapacity`, `rowsCount`, `columnsCount`, `accessibleSeats`).
- Enforces `examCapacity <= Classroom.capacity`.
- `allocateExaminationSeating` supports deterministic row/column layouts (`A-01`, `A-02`...), class-level interleaving, accessible seating prioritization, and locked confirmation (`ExaminationSeat.isLocked`).
- Generates print-ready private A4 PDF seating plans stored in `@arclivo/storage` under `schools/{schoolId}/private/examinations/seating-plans/`.
