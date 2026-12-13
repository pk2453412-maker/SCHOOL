# Mobile Authentication Architecture

## Flow & Token Handling
1. **School Discovery (`POST /api/auth/discover`)**: Resolves public approved school branding (`name`, `schoolCode`, `logoUrl`, `supportedLoginMethods`) before login without exposing internal tenant tables or member lists.
2. **Credential Login (`POST /api/v1/mobile/auth/login`)**: Validates credentials via the centralized `@arclivo/auth` engine with `deviceType` (`ANDROID` | `IOS`), `deviceKeyId`, and `deviceName`. Supports MFA two-factor challenges (`POST /api/v1/mobile/auth/two-factor`), school invitation acceptance (`POST /api/v1/mobile/auth/accept-invitation`), and password recovery (`POST /api/v1/mobile/auth/recovery/{request,confirm}`).
3. **Token Placement**:
   - **Short-lived Access Token (JWT HS256)** is held strictly in volatile memory (`useAuthStore`) and injected into `Authorization: Bearer <token>` headers by `createMobileApiClient`. Never written to AsyncStorage or logs.
   - **Refresh Token & `deviceKeyId`** are stored in OS-backed `expo-secure-store` (`WHEN_UNLOCKED_THIS_DEVICE_ONLY`).
4. **Concurrent Refresh Rotation & Reuse Detection**:
   - Server `refreshAuthSession` in `packages/auth/src/services/session.service.ts` performs atomic `updateMany({ where: { id, revokedAt: null }, data: { revokedAt, revocationReason: "refresh_rotation" } })`.
   - Reuse of an already-rotated refresh token triggers `REFRESH_TOKEN_REUSE_DETECTED` and revokes the session chain.
   - Mobile `refreshMobileSessionSingleFlight()` coalesces concurrent 401 responses into a single `/api/v1/mobile/auth/refresh` request and wipes local auth state + TanStack Query cache if rejected.
5. **Bearer Session Verification (`packages/auth/src/guards/session.guard.ts`)**:
   - `getAuthSessionFromBearerToken()` verifies JWT signature/claims (`issuer: arclivo-school-cloud`, `audience: arclivo-mobile`) AND checks live unrevoked `AuthSession`, `User`, `School`, `Membership`, and `Branch` status in PostgreSQL on every protected request.
6. **Logout & Revocation (`POST /api/v1/mobile/auth/logout`)**: Supports current-device sign-out and all-device revocation (`allDevices: true`), clears SecureStore tokens, unregisters push tokens, clears TanStack Query cache, removes temporary private files, and clears pending offline drafts.
