# Phase 2 — Communication & Parent-Teacher Meetings

- **Teacher Directory & Messaging (`/portal/parent/messages`)**: Scoped strictly to the active child's assigned class teacher and subject teachers via `getVerifiedGuardianTeachersAndThreads`, `getVerifiedGuardianThreadDetail`, and `sendVerifiedGuardianTeacherMessage`. Does not expose personal phone numbers or unrelated staff accounts. Supports mobile list/detail back navigation, sending/sent/failed states, and retry. No fake read receipts are displayed.
- **Parent-Teacher Meetings (`/portal/parent/meetings`)**: Wraps existing transactional `ParentMeetingsPanel` with `ParentPageHeader`, preserving server-authoritative slot availability, duplicate booking protection, and cancellation policy via `/api/v1/school/self-service/parent/meetings`.
- **School Announcements (`/portal/parent/announcements`)**: Reuses `GET/PATCH /api/v1/school/communication/announcements` which filters strictly to `PUBLISHED` notices scoped to `LINKED_GUARDIAN` enrollments and supports explicit parent acknowledgement when `requiresAcknowledgement` is true.
- **Safety**: Zero real SMS, email, WhatsApp, or push messages were sent during local testing.
