# Mobile Session Management & State Machine (Phase 1)

## Authentication State Machine (`src/stores/auth.store.ts`)
Valid states tracked in `authState`:
- `"initializing"` — App cold start checking persisted `selectedSchool`, `deviceKeyId`, and `SecureStore` refresh token before rendering protected routes.
- `"school_selection"` — No valid school selected yet; routes to `/(auth)/school-select`.
- `"unauthenticated"` — School selected (`SPS-DEMO-001` preserved), ready for credential entry at `/(auth)/login`.
- `"verification_required"` — Password accepted; MFA verification pending (`challengeToken` held in memory only).
- `"authenticating"` — Login/refresh submission active; prevents duplicate parallel credential posts.
- `"authenticated"` — Memory `accessToken` + validated `MobileBootstrapPayload` active; navigation unlocked for authorized role(s).
- `"refreshing"` — `refreshMobileSessionSingleFlight()` active; all concurrent `401` callers await the single rotation promise.
- `"session_expired"` — Refresh token expired or replay detected; session cleared, `selectedSchool` preserved, friendly banner shown on sign-in.
- `"session_revoked"` — Session explicitly revoked server-side or via "Sign out all devices"; requires fresh sign-in.
- `"temporarily_unavailable"` — Network offline, DNS/timeout, or backend `503` maintenance; valid session NOT logged out or wiped.

## Security & Isolation Guarantees
1. **Access vs. Refresh Split**: `accessToken` never touches disk (`SecureStore` or `AsyncStorage`); `refreshToken` uses `Expo SecureStore` (`WHEN_UNLOCKED_THIS_DEVICE_ONLY`).
2. **Boundary Isolation on Context Change**: Changing school (`setSelectedSchool`), active role (`setActiveRole`), logout (`resetAll`), or session expiration increments `workspaceEpoch` and calls `clearPrivateMobileQueryCache()`.
3. **Resilience Against Transient Failures**: Temporary connectivity drops (`NETWORK_UNREACHABLE`), timeouts (`REQUEST_TIMEOUT`), `5xx` server errors, and ordinary `403 FORBIDDEN` responses NEVER log the user out or erase the refresh token.
4. **Concurrency Control**: `inflightRefreshPromise` and `runWithSessionTransitionLock()` prevent parallel token rotations from racing and invalidating valid tokens.
5. **UX Recovery Policy (`ApiQueryErrorState`)**: Invalid/expired sessions show a clean **Sign in** recovery action rather than an infinite Retry loop on an invalid session.
6. **App Foreground & Lifecycle Sync**: Returning to foreground (`app/_layout.tsx`) re-evaluates connectivity, biometric lock state, and offline sync queue without exposing unverified cached data.
