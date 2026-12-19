# Remaining school roles

## Examination Controller

Existing leadership examination screens: `examinations/index.tsx` and `[id].tsx` (schedules, marks status, report cards, publication actions subject to backend locking). Route checks enforce examination permissions. Examination-lock override flows and connected publication evidence remain pending.

## Academic Coordinator

Existing leadership academics routes: classes, subjects, timetable, workload, homework and lesson-plan review, plus teacher assignments. Uses the Principal/Leadership route group with permission-gated navigation.

## Vice Principal and Branch Admin

Reuse Admin/Principal/Leadership routes and components. Branch scope remains enforced by backend session/branch headers and existing permission checks; no new unrestricted school-wide role was added.

## Website Manager

New `app/(leadership)/website.tsx` displays `GET /api/v1/school/website/overview`, pages, setup checklist, and confirms mobile preview review. Complex visual-builder editing stays on the authorized web ERP.

## Other discovered school roles

School Owner, Branch Admin, Counsellor, HR/Finance/Operations staff map to existing capability-driven workspaces or Campus Operations desks. Platform admin and the separate sales application remain outside the school mobile workspace.
