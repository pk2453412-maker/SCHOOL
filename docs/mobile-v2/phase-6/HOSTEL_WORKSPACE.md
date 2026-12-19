# Hostel workspace

Implemented in `apps/mobile/src/features/operations/hostel-desk.tsx`.

## Connected endpoints

- `GET /api/v1/school/hostel/overview`
- `GET /api/v1/school/hostel/hostels`
- `GET /api/v1/school/hostel/rooms`
- `GET /api/v1/school/hostel/allocations?status=ACTIVE`
- `POST /api/v1/school/hostel/allocations/{allocationId}/checkout`
- `GET /api/v1/school/hostel/attendance?date=YYYY-MM-DD`
- `POST /api/v1/school/hostel/attendance`
- `GET /api/v1/school/hostel/leave-requests?status=PENDING`
- `PATCH /api/v1/school/hostel/leave-requests/{requestId}` with `APPROVED` or `REJECTED`

## Behavior

- Overview shows total/occupied/vacant rooms and active residents.
- Rooms list capacity and occupancy.
- Residents list supports authorized checkout.
- Roll call uses active residents and posts real attendance records.
- Leave requests can be approved or rejected; the server keeps the audit record.

## Added in follow-up

- Bed allocation form using `POST /api/v1/school/hostel/allocations` with student search, vacant-bed selection, effective date, and active academic session.
- Gate Passes tab using `GET /api/v1/school/hostel/gate-passes`, `POST .../{id}/release` (verified pickup name confirmation), and `POST .../{id}/return`.

## Remaining

Room creation, allocation transfer form, gate-pass creation, and connected occupancy tests.
