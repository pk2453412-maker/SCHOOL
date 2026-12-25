# Phase 22 — Appointment Scheduling & Conflict Tests

**Scope:** `FrontOfficeAppointment` (`front-office.service.ts`), `@arclivo/operations/front-office` (`assertAppointmentTransition`, `findAppointmentConflict`, `getSchoolDateIso`), Web `FrontOfficePortal.tsx`, and Android `/(receptionist)/appointments.tsx`.

---

## 1. Executed Test Cases

| Case ID | Scenario | Verified Behavior / Rule | Evidence | Status |
| :--- | :--- | :--- | :--- | :--- |
| **CS-APT-01** | Host appointment 30-minute overlap protection (`createVisitorAppointment`) | Second appointment within 15 minutes for the same `hostEmployeeId` fails with `409 HOST_APPOINTMENT_CONFLICT` under `pg_advisory_xact_lock` serialization | `tests/qa/phase22-counsellor-backend.test.ts` | **PASS** |
| **CS-APT-02** | Premature completion prevention (`transitionVisitorAppointment`) | Transitioning to `COMPLETED` before `scheduledAt` fails with `409 APPOINTMENT_NOT_DUE` | `tests/qa/phase22-counsellor-backend.test.ts` | **PASS** |
| **CS-APT-03** | Confirmed appointment cancellation (`CONFIRMED -> CANCELLED`) with mandatory reason | Transitions cleanly on backend (`assertAppointmentTransition`) and on Web UI (`Cancel` button on `CONFIRMED` row) | `tests/qa/phase22-counsellor-backend.test.ts`, `tests/qa/phase22-counsellor-appointments-web.test.tsx` | **PASS** |
| **CS-APT-04** | Web appointment search & status/timezone filtering parity | Filters confirmed appointments and queries by visitor/host/purpose on Web `FrontOfficePortal` | `tests/qa/phase22-counsellor-appointments-web.test.tsx` | **PASS** |
| **CS-APT-05** | Android Receptionist appointment workflow regression (`create`, `today` timezone calc, transitions) | Full mobile receptionist suite passes without regression | `apps/mobile/tests/phase09-receptionist.test.tsx` (`60/60` mobile suite PASS) | **PASS** |
| **CS-APT-06** | Live PostgreSQL appointment persistence across timezone boundaries | Real DB query execution | Unavailable (Docker PostgreSQL engine absent) | **BLOCKED** |
