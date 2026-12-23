# Phase 14 Remaining Environment Blockers & Phase 15 Readiness

1. **Android APK Native Export (`pnpm --filter @arclivo/mobile export:android`):** Blocked by pre-existing missing `expo-location` & `expo-task-manager` offline pnpm store cache from Phase 11.
2. **Unrelated Pre-Existing `tsc` Issue in `@arclivo/operations`:** `src/transport/hmac-sha256.ts(100,5)` (`Uint8Array<ArrayBufferLike>` strict buffer typing) predates Phase 14.
3. **Physical Hardware & Production Staging:** Camera hardware scanning, thermal/A4 physical printer output, Apple/iPhone Safari PWA standalone install, and live production Postgres staging remain **IMPLEMENTED BUT UNVERIFIED** pending Phase 15 full staging & hardware QA.
