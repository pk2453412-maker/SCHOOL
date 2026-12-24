# Mobile Development Guide (`apps/mobile`)

## Prerequisites
- Node.js `>=24.0.0` and pnpm `>=10.0.0` (workspace-pinned pnpm `10.28.0`). The Phase 10 host has Node `24.11.1` and pnpm `10.28.0`.
- On Windows without Administrator symlink privileges, install workspace packages using:
  `npm.cmd exec --yes --package=pnpm@10.28.0 -- pnpm install --no-frozen-lockfile --config.node-linker=hoisted --config.package-import-method=copy`
- For Android native builds (emulator/APK/AAB): JDK 17, Android SDK (`ANDROID_SDK_ROOT` or `ANDROID_HOME`) with build-tools `36.0.0`, and platform-tools (`adb`) are required. JDK 17 is present on the Phase 10 host; the Android SDK, `adb`, and system Gradle are absent, so no local APK/AAB can be built or installed here.
- For iOS native builds/simulators: macOS with Xcode, CocoaPods, and an Apple Developer membership are required.

## Commands
- Validate public Expo configuration: `Push-Location apps/mobile; ..\..\node_modules\.bin\expo.cmd config --type public`
- TypeScript check: `.\node_modules\.bin\tsc.cmd -p apps/mobile/tsconfig.json --noEmit`
- Run mobile Vitest suites (auth, security, offline sync, 3-school journeys): `.\node_modules\.bin\vitest.cmd run --config apps/mobile/vitest.config.ts`
- Export production Metro bundle (Android): `Push-Location apps/mobile; ..\..\node_modules\.bin\expo.cmd export --platform android --output-dir dist/android` (Phase 10: completed; this verifies JavaScript bundling only, not APK/AAB compilation).
- Start Metro dev server: `pnpm --filter @arclivo/mobile start`

## Environment Configuration (`apps/mobile/.env.example`)
Only use `EXPO_PUBLIC_*` keys for public endpoints and branding:
- `EXPO_PUBLIC_API_BASE_URL` (e.g., `https://api.school.arclivolabs.com` or `http://10.0.2.2:3000` in dev)
- `EXPO_PUBLIC_PORTAL_BASE_URL`
- `EXPO_PUBLIC_APP_NAME=Arclivo School Cloud`
- `EXPO_PUBLIC_APP_ENV=development|preview|production`
- `EXPO_PUBLIC_APP_CHANNEL=development|preview|production`
- Never put PostgreSQL URLs, JWT secrets, payment secrets, SMTP passwords, or FCM service accounts in `.env*` mobile files.
