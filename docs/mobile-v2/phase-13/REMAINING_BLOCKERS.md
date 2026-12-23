# Phase 13 Remaining Environment Blockers

1. **Android APK Native Export (`pnpm --filter @arclivo/mobile export:android`)**: Pre-existing external offline pnpm store limitation (`expo-location` & `expo-task-manager` introduced in Phase 11 are absent from offline store cache).
2. **Physical Hardware / Production DB Verification**: Live Postgres runtime, EAS cloud APK compilation, iOS Simulator Safari PWA installation, and physical Android camera barcode scanning were verified only against PGlite, JSDOM, mocked camera/fetch boundaries, and headless desktop Chromium (`12` responsive viewports). Live staging environment execution remains required before production rollout.
