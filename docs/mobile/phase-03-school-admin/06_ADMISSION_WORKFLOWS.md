# 06 — Admission & Guardian Workflows (Phase 03)

## Admission Applications (`app/(leadership)/admissions/`)
- `index.tsx`: Search + status filter (`ALL`, `SUBMITTED`, `UNDER_REVIEW`, `SHORTLISTED`, `ACCEPTED_FOR_NEXT_STEP`, `REJECTED`) backed by `GET /api/v1/school/cms/admission-applications`.
- `[id].tsx`: Detail view with attached docs, Approve (`ACCEPTED_FOR_NEXT_STEP`), Reject (`REJECTED` with confirmation), and **Convert to Active Student** (`POST /api/v1/school/admissions/[id]/convert` with `assignPlacementNow: true`, `autoAssignRollNumber: true`) redirecting straight to the new student profile.

## Admission Enquiries (`app/(leadership)/admissions/enquiries.tsx`)
- Lists enquiries from `GET /api/v1/school/cms/admission-enquiries` with status filter (`NEW`, `CONTACTED`, `FOLLOW_UP`, `INTERESTED`, `CONVERTED_TO_APPLICATION`, `CLOSED`).
- One-tap workflow advancement (`PATCH /api/v1/school/cms/admission-enquiries`).
- Note: Backend route `apps/web/src/app/api/v1/school/cms/admission-enquiries/route.ts` exposes `GET` and `PATCH` only (no admin `POST` create handler exists).

## Guardian Management (`app/(leadership)/guardians/index.tsx`)
- Searchable paginated directory (`GET /api/v1/school/guardians`).
- **Upgraded in Phase 03:** Tapping a guardian opens a BottomSheet backed by `GET /api/v1/school/guardians/[id]` showing phone, email, occupation, and **all linked children (siblings)** with primary-contact indicator and direct navigation to each child's student profile.
