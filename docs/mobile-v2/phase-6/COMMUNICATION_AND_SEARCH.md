# Communication and universal search

## Communication

- Existing school communication surfaces are retained for Parent, Teacher, Student, and Admin roles: announcements, authorized conversations, meeting and support/request flows.
- Uses existing communication endpoints and moderation/safeguarding rules. No unrestricted social network or private minor messaging was added.
- Message delivery/read receipts are only shown when backend records provide them.

## Universal search

- Existing role-aware search screens for leadership, Parent, Student, and Teacher use server-side `/api/v1/school/search` or role-scoped search endpoints with pagination and record restrictions.
- Supports compact input, relevant filters, debounced requests, recent searches where appropriate, loading/empty states, and authorized destination navigation.
- Sensitive search history is not persisted unnecessarily.

## Verification status

Automated UI/route tests pass for existing search and communication components. Connected search result accuracy and cross-role communication flows are pending.
