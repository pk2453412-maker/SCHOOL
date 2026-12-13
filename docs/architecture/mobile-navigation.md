# Mobile Navigation Architecture (Expo Router)

## Role Tab Groups & Route Protection
Each authorized role exposes a dedicated 5-tab navigation shell defined in `@arclivo/portal-core` (`mobileTabNavigation`) and mounted under `apps/mobile/app/`:
- **`/(student)`**: Home (`index`), Learning (`learning`), Calendar (`calendar`), Results (`results`), More (`more`), plus secondary stack screens (`homework`, `homework/[id]`, `quizzes`, `quiz/[id]`, `courses/[id]`, `attendance`, `campus`, `documents`, `profile`) hidden via `href: null`.
- **`/(parent)`**: Home (`index`), Academics (`academics`), Fees (`fees`), Messages (`messages`), More (`more`), plus `leave`, `meetings`, `payment-return`, `transport-hostel`, `documents`.
- **`/(teacher)`**: Home (`index`), Classes (`classes`), Attendance (`attendance`), Homework (`homework`), More (`more`), plus `homework-create`, `submission-review`, `marks`, `lesson-plans`, `meetings`. Teachers access employee self-service via `/(employee)` without duplicate credentials.
- **`/(employee)`**: Home (`index`), Attendance (`attendance`), Tasks (`tasks`), Leave (`leave`), More (`more`), plus `payslips`, `documents`, `assets`, `profile`.
- **`/(admin)`**: Overview (`index`), People (`people`), Approvals (`approvals`), Reports (`reports`), More (`more`), plus `operations` (role-gated Librarian, Transport, Hostel, Inventory, Reception/Gate desks).
- **`/(shared)`**: `notifications`, `notification-preferences`, `document-viewer`, `scanner`, `settings`, `security`, `offline-queue`, `requests`.

## Security Boundary
- Every tab dashboard checks `RoleGuard` (`availableRoles` from server `/api/v1/mobile/me`). Hiding tabs is strictly presentational; every screen's backend query/mutation enforces server RBAC, identity links, guardian scope, and PostgreSQL RLS.
