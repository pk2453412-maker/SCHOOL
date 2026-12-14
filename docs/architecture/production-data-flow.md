# Production Data Flow

> **Verification boundary:** The flows below are the intended production design. They are not evidence that a VPS, provider, database role, certificate, or production secret is currently configured or reachable. See [release readiness](../RELEASE_READINESS.md).

1. **Ingress & Host Classification**:
   - Nginx (`infrastructure/nginx/platform.conf`, `tenant-sites.conf`) terminates TLS, enforces security headers, rate-limits `/api/auth/` and `/api/v1/mobile/auth/`, blocks unknown HTTP `Host` headers, blocks direct access to `/private/`, `/storage/private/`, `/backups/`, `/quarantine/`, and `/temp/`, and forwards verified traffic to `web:3000`.
   - Next.js `proxy.ts` classifies requests into platform marketing, `/admin`, `/portal`, API, or verified tenant custom domains / subdomains (`/sites/<slug>`).
2. **Authentication & Session Binding**:
   - Web sessions use HTTP-only secure cookies; mobile clients authenticate against `/api/v1/mobile/auth/login` with short-lived access tokens held in memory (`session-client.ts`) and rotated refresh tokens persisted in Expo SecureStore (`secure-storage.ts`), bound server-side to `MobileDeviceRegistration` + `MobileSession` + `MobileRefreshToken`.
3. **Tenant & RBAC Execution**:
   - Protected routes verify the session server-side, construct a verified actor context, enter `withTenantTransaction(...)` (`set_config(..., true)` + `validateTenantResources`), and evaluate `authorizeSchoolPermissionInTransaction(...)` or `authorizePlatformPermission(...)`.
4. **Private Files & Payments**:
   - Private files (payslips, report cards, student documents, receipts) require authenticated ownership/relationship authorization before reading from `STORAGE_ROOT/private/schools/<schoolId>/...` or streaming via internal controls.
   - Fee and subscription checkouts compute payable amounts server-side (`bigint` minor units), verify webhook HMAC signatures on raw request bodies, and post balanced double-entry accounting journals before issuing verified receipts.
