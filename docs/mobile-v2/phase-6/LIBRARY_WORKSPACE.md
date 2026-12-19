# Library workspace

Implemented in `apps/mobile/src/features/operations/library-desk.tsx`, reached from Campus Operations for authorized library roles.

## Connected endpoints

- `GET /api/v1/school/library/overview`
- `GET /api/v1/school/library/libraries`
- `GET /api/v1/school/library/books`
- `GET /api/v1/school/library/members`
- `GET /api/v1/school/library/copies` (`status=AVAILABLE`)
- `POST /api/v1/school/library/loans/issue`
- `POST /api/v1/school/library/loans/return-by-barcode`
- `GET /api/v1/school/library/loans?status=ACTIVE`
- `POST /api/v1/school/library/loans/{loanId}/renew`
- `GET /api/v1/school/library/reservations`

## Behavior

- Overview metrics from backend counts.
- Issue selects a real member and an available copy; backend validates eligibility and limits.
- Return posts barcode and copy condition.
- Renewal posts to the loan endpoint.
- Search is server-side for catalogue/member lookup.
- Scanner button opens the shared scanner; manual barcode entry remains available.

## Added in follow-up

- Reservation creation from the Reservations tab (member search, library, book edition) using `POST /api/v1/school/library/reservations`.
- Reservation cancellation using `POST /api/v1/school/library/reservations/{id}/cancel`.

## Remaining

Automatic scanner-to-return transfer and connected circulation evidence are pending.
