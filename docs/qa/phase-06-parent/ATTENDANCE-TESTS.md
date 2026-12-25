# Parent attendance tests

## Coverage discovered

Website route `/portal/parent/attendance`, Android route `apps/mobile/app/(parent)/attendance.tsx`, Parent attendance detail API, session/month selection, attendance summary and correction request link are present. Linked-child attendance permission is checked by the verified guardian service.

## Verification status

- Parent attendance panel automated tests ran as part of the focused Parent web run and passed.
- Android Parent dashboard uses the selected child's attendance payload; request scope is covered by the Parent mobile workflow test suite.
- Dashboard service failures now retain an `attendance` unavailable section rather than silently converting to a not-marked/empty state.
- Daily/monthly percentages, school-local date boundaries, correction approval, notification delivery and cross-portal update were not compared with PostgreSQL records.
- Calendar colors, holidays, late/half-day rules and timezone behavior were not visually or end-to-end tested.

End-to-end attendance workflows remain blocked by the unavailable isolated PostgreSQL QA database and authenticated browser/device runtime.
