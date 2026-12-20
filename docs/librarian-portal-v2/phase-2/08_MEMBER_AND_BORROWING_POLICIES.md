# 08 — Member and Borrowing Policies

- Library members reuse existing `Student` (`preferredDisplayName`, `admissionNumber`) and `Employee` (`displayName`, `employeeCode`) master records — zero duplicated person tables.
- New **Member Detail API** (`GET /api/v1/school/library/members/[memberId]`, `getLibraryMemberDetail()` in `library-phase2.service.ts`):
  - Exposes borrowing eligibility (`activeLoanCount`, `overdueCount`, `remainingCapacity`, `totalQuotedFinesMinor`), active policy, loans, and reservations.
  - Privacy-safe: deliberately omits confidential HR/payroll, personal phone, email, or home address fields.
- Existing borrowing policy manager (`/portal/library/policies`, `saveLibraryPolicy()`) preserved with per-library, per-member-type rules (`maxLoans`, `loanDays`, `maxRenewals`, `graceDays`, `reservationHoldHours`, `fineMinorPerDay`, `fineCurrencyCode`).
