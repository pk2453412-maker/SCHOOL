# Mobile Security Model

## Defense-in-Depth Boundaries
1. **Untrusted Client Principle**: Mobile clients are never trusted for tenant IDs, roles, guardian links, marks, fees, or quiz timing. All protected endpoints verify `Authorization: Bearer` tokens in `getAuthSessionFromBearerToken()` against PostgreSQL `AuthSession`, `Membership`, and RLS (`withTenantTransaction`).
2. **Deep-Link Hardening (`apps/mobile/src/security/deep-link.ts`)**: Rejects unrecognized domains/schemes and blocks URLs attempting to include `token`, `access_token`, `refresh_token`, `jwt`, `session`, `secret`, `password`, `student_id`, or `marks`.
3. **Untrusted QR/Barcode Input (`qr-validator.ts` + `verifyMobileScannedCode`)**: Rejects `http://`, `https://`, `javascript:`, `data:`, `file:`, `intent:`, and `<script` payloads; logs `UNTRUSTED_QR_REJECTED` security events; and flags `requiresStaffIdentityCheck: true` on child IDs, visitor passes, and gate passes because barcode possession never authorizes releasing a child.
4. **Minimum Device Permissions (`app.config.ts`)**: Only requests `CAMERA`, `USE_BIOMETRIC`, and `POST_NOTIFICATIONS` on demand; explicitly blocks fine/coarse/background location, microphone audio recording, and contacts reading on Android.
5. **Privacy-Safe Diagnostics (`diagnostics.ts` + `POST /api/v1/mobile/diagnostics`)**: Redacts Bearer tokens, emails, salaries, marks, CVVs, PINs, and long numbers before transmission or `writeAuditEvent` persistence.
6. **Certificate Validation**: Production endpoints require HTTPS without disabling TLS validation.
