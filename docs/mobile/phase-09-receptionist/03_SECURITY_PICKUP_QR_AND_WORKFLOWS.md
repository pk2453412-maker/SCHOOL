# 03 — Receptionist Security, Pickup Verification, QR Passes & Workflows (Phase 09)

## Student Early Departure / Pickup Safety Controls (`pickup-releases.tsx`)
1. **Verified Guardian Link Prerequisite:** Only `StudentPickupRelease` rows created by an active, verified guardian relationship (`guardianConsentAt` set on server) enter the Receptionist queue.
2. **Active Authorization Revalidation:** `getMobileReceptionistDashboard()` joins `StudentGuardianRelationship` (`status === "ACTIVE" && isAuthorizedPickup && !revokedAt`). When authorization is revoked/suspended, `pickup-releases.tsx` displays `Authorization Revoked / HOLD` and disables `Verify ID & Release`.
3. **Separation of Duties:** Both the UI (`canReleaseByCurrentUser`) and backend (`releaseStudentPickup`) prevent the same user account that gave guardian consent from also executing physical handover release (`403 SEPARATION_OF_DUTIES`).
4. **Explicit ID Confirmation:** Releasing requires `ConfirmationDialog` confirmation + `{ identityVerified: true, idempotencyKey }` on `POST /api/v1/school/front-office/pickup-releases/[pickupId]/release`. Rejecting requires a `reason` >= 3 characters.

## Opaque Visitor Pass & QR Code Design
- `VerificationCode` encodes only `VISITOR:<passToken>` (random UUID) — **zero phone numbers, student names, or ID numbers** exist inside the QR payload.
- `VisitorQrScanner` validates via authenticated `POST /api/v1/mobile/qr/verify` (`expectedKind: "VISITOR_PASS"`), returning server-verified status (`CHECKED_IN` vs expired/checked-out).
- Visitors remain checked in until explicit Receptionist checkout confirmation (`PATCH /api/v1/school/front-office/visitors/[id]/checkout`) — no automatic end-of-day checkout occurs.

## Live PostgreSQL & Device Status
- **Live PostgreSQL End-to-End Workflows:** Local `arclivo-school` Docker PostgreSQL (`127.0.0.1:55432`) is **OFFLINE** (`PORT_CLOSED 55432`, `DOCKER_EXIT=1`; note `port 5432`/`3000` belong to a separate workspace directory). Therefore live DB E2E runs, emulator screenshots, physical Android, and iPhone Safari PWA device tests are **BLOCKED / NOT EXECUTED**.
