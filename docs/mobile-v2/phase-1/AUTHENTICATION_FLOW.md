# Mobile Authentication Flow (Phase 1)

## End-to-End Lifecycle (16 Verified Stages)
1. **Launch & Env Validation**: `app/_layout.tsx` -> `app/index.tsx` checks `getMobilePublicEnvironment()` (`src/config/public-env.ts`). Missing/invalid production configuration stops at an actionable setup screen instead of silently querying wrong hosts.
2. **School Discovery**:
   - Unbranded master app lands on `/(auth)/school-select`.
   - `discoverSchoolByCode()` (`src/features/school/school-discovery.ts`) sends `{ schoolCode }` to `POST /api/auth/discover`.
   - **Root fix applied**: `discoverPublicSchool()` (`packages/auth/src/services/discovery.service.ts`) normalizes whitespace and casing (`.trim().toUpperCase()`) so `"sps-demo-001"` resolves cleanly to Sunrise Public School (`SPS-DEMO-001`).
   - Branded white-label APKs (`env.brandedApp`) auto-lock `selectedSchool` and block cross-school switching (`selectedSchoolSchema` validation).
3. **School Branding & Context Load**: Discovery returns `{ name, schoolCode, logoUrl, supportedLoginMethods }`, stored via `useAuthStore.setSelectedSchool()` and persisted safely in AsyncStorage (`arclivo.mobile.selectedSchool`).
4. **Credential Submission (`/(auth)/login`)**: React Hook Form + Zod submit `{ identifier, password, schoolCode, deviceKeyId, deviceType }` to `POST /api/v1/mobile/auth/login`. Passwords are never persisted or logged.
5. **Server-Side Authentication**: Backend verifies tenant status, password hash, membership, and audits via `recordAuthAuditLog()` (`$executeRaw INSERT INTO "audit_logs"` without `RETURNING *` to respect PostgreSQL `arclivo_auth` least-privilege `INSERT` grants).
6. **Two-Factor Challenge (`/(auth)/two-factor`)**: When `requiresTwoFactor` is returned, auth state moves to `"verification_required"`, holding `challengeToken` only in volatile memory until `/api/v1/mobile/auth/two-factor` issues tokens.
7. **Token Storage (`src/security/secure-storage.ts`)**: `accessToken` is kept strictly in Zustand volatile memory; `refreshToken` and random `deviceKeyId` are saved in OS `Expo SecureStore` (`WHEN_UNLOCKED_THIS_DEVICE_ONLY`).
8. **Bootstrap Retrieval (`GET /api/v1/mobile/me`)**: Loads authenticated `MobileBootstrapPayload` (user, school branding colors/currency/timezone, branch, academic session, available workspaces, student/employee/children identities, permissions, mobile policy).
9. **Role & Permission Resolution**: `useAuthStore` resolves `activeRole` (`ADMIN` / `TEACHER` / `STUDENT` / `PARENT` / `EMPLOYEE`), never elevating privilege implicitly without backend authorization.
10. **Multi-Role Switching (`/(workspace)/select`)**: Accounts with `availableRoles.length > 1` or multi-school memberships can switch context; `setActiveRole()` increments `workspaceEpoch` and triggers `clearPrivateMobileQueryCache()`.
11. **Dashboard & Tab Routing**: `homeRouteForRole(activeRole)` opens `/(admin)`, `/(student)`, `/(parent)`, `/(teacher)`, or `/(employee)`, wrapped in `<WorkspaceRouteGuard>` + deep link validator (`src/security/deep-link.ts`).
12. **Authenticated Requests**: Every request attaches `Authorization: Bearer <accessToken>` and `X-Api-Version: 1.0`.
13. **Single-Flight Token Renewal**: On `401` with expired access token, `refreshMobileSessionSingleFlight()` locks concurrent callers into one `POST /api/v1/mobile/auth/refresh` rotation, writes the new refresh token to SecureStore, and replays queued requests.
14. **Revocation / Expiry Handling**: Replay of a stale/revoked refresh token returns `401 SESSION_EXPIRED` cleanly (repaired from previous PostgreSQL `42501` `500`), clears tokens/private cache (`clearPrivateMobileQueryCache()`), preserves `selectedSchool`, transitions to `"session_expired"` or `"session_revoked"`, and routes back to school-specific sign-in.
15. **Logout (`performSecureLogout`)**: Calls `/api/v1/mobile/auth/logout`, purges SecureStore refresh token, clears private temporary downloads (`clearTemporaryPrivateDocuments()`), clears React Query cache, and resets `authState` cleanly.

## Root Cause of "Expired or Revoked Session" Error Fixed in Phase 1
- **Symptom**: Users logged in successfully, then hit unexpected session-expired/revoked failures during token rotation or workspace context queries.
- **Actual Root Cause**: `packages/auth/src/services/session.service.ts` (line 439) and `workspace.service.ts` (4 call sites) used `prisma.auditLog.create(...)`, which Prisma compiles to `INSERT INTO "audit_logs" ... RETURNING *`. Because the `arclivo_auth` PostgreSQL role intentionally lacks `SELECT` privileges on `audit_logs` (holding `INSERT`-only append permission), Postgres rejected the `RETURNING` clause with `42501: permission denied for table audit_logs`, aborting session-revocation/audit writes with HTTP `500`.
- **Fix**: Introduced `recordAuthAuditLog(prisma, input)` using `$executeRaw` `INSERT INTO "audit_logs"` with explicit columns and no `RETURNING` clause across all 5 auth audit write paths. Verified live end-to-end (`rotate + stale replay -> 401 SESSION_EXPIRED`, `0` Postgres permission errors).
