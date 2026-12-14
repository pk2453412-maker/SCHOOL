# White-Label Application Security Controls

## Threat Mitigations Verified in Code

1. **Multi-Tenant & School-Locked Isolation:**
   - All 15 database tables enforce `ENABLE ROW LEVEL SECURITY` and `FORCE ROW LEVEL SECURITY` plus composite `(application_id, school_id)` foreign keys.
   - Branded Android builds (`brandedApp === true`) disable UI school switching (`/(auth)/school-select` redirects to `/(auth)/login`), enforce school lock inside `useAuthStore` & `performWorkspaceSwitch`, validate `bootstrap.school.id` matching in `finalizeAuthenticatedSession`, and require server-verified membership at login.
   - Branded PWAs verify custom-domain host identity (`domain.schoolSlug === schoolSlug`) and reject cross-school manifest/icon/worker requests (`404`).

2. **Granular Least-Privilege RBAC (`platform.mobile_apps.*`):**
   - All 12 permissions registered in `packages/permissions/src/registry/permission-registry.ts`.
   - `platform.mobile_apps.manage_signing` and `platform.mobile_apps.download_artifacts` accept ONLY their exact dedicated permission grants without legacy fallbacks.

3. **Signing Key & Secret Protection:**
   - Keystores are generated strictly via parameterized args (`buildKeytoolGenArgs`) or `keystore-gen.sh` into isolated `MOBILE_SIGNING_ROOT`, never stored in PostgreSQL or artifact folders.
   - `sanitizeBuildLogMessage` redacts `Authorization: Bearer/Basic`, passwords, secrets, tokens, and `postgresql://`/`redis://` URIs before persisting `ApplicationBuildLog` records.

4. **Upload & Input Validation:**
   - Strict Zod schemas block `<script>`, `javascript:`, event handlers, non-hex colors, unreserved Android packages, and path-traversal `..` sequences.
   - Binary signature checks reject spoofed MIME types and SVG XML uploads.

5. **Service Worker Cache Safety:**
   - Never caches `/api/*`, `/portal/*`, `/admin/*`, `/school/*`, `/login`, `/activate`, `/logout`, or authenticated HTML; cleans school-prefixed caches safely on update and logout.
