# Phase 12 — Missing and unverified coverage

## Blocked by runtime access

- PostgreSQL-backed flows with isolated synthetic school records could not be run. Phase 11 recorded that Docker Desktop's Linux engine pipe was unavailable; no migration or production database action was attempted.
- No authenticated synthetic Examination Controller, teacher, student or guardian session was available for browser/PWA interaction.
- No Android emulator or physical device session was available for screen, camera/QR, offline/online transition, print or file-share verification.
- Screenshots and generated test documents are therefore not present. The screenshot folders explain this limitation.

## Not tested end to end

- Complete create → approve/publish timetable → teacher/student/parent synchronization.
- Real Prisma transaction isolation for simultaneous schedule publication, marks approval and correction.
- Seating allocation and actual hall/bench export on school records.
- Online exam timer, answer persistence, interruption recovery and submission.
- Admit-card, marksheet, report-card and consolidated report rendering, download and print across browser/PWA/Android.
- Dashboard totals and analytics compared with a known isolated PostgreSQL fixture.
- Rechecking, supplementary and promotion flows across all connected portals.

## Implementation boundary

The repository contains code for many listed modules. This phase did not invent new grading bands, passing marks, rank policy or school-specific examination rules. Deferred assessments now remain incomplete until marks are supplied; they are not treated as an exemption or numeric zero. Existing permission policies and approval surfaces were preserved.
