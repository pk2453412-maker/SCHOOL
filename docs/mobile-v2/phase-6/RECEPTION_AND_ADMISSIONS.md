# Reception and admissions workspace

## Reception

Implemented in `apps/mobile/src/features/workspace/reception-desk.tsx`.

Endpoints: `GET /api/v1/school/front-office/visitors`, `POST /api/v1/school/front-office/visitors`, `PATCH /api/v1/school/front-office/visitors/{id}`, `GET /api/v1/school/front-office/appointments`, `POST /api/v1/school/front-office/appointments`, `PATCH /api/v1/school/front-office/appointments/{id}`.

Flows: visitor check-in/out with idempotent submission keys; appointment list, create with staff/host selection, and cancel.

Remaining: visitor pass display, enquiry creation UI, and connected front-office verification.

## Admissions

Existing screens: `app/(leadership)/admissions/index.tsx` (applications/filter/status), `[id].tsx` (review, approve/reject, enrollment conversion).

New screen `app/(leadership)/admissions/enquiries.tsx` uses `GET /api/v1/school/cms/admission-enquiries` and `PATCH /api/v1/school/cms/admission-enquiries/{id}` to filter and advance follow-up status.

Remaining: verification checklist UI, document review annotations, and connected enrollment evidence. School enquiries stay separate from the platform sales application.
