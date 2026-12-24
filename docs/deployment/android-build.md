# Android Build Guide (`com.arclivolabs.schoolcloud`)

## Profiles (`apps/mobile/eas.json`)
- **Development Client (`development`)**: Internal APK with `expo-dev-client` for physical device / emulator debugging (`npx eas build --platform android --profile development` or local `npx expo run:android`). Required for native modules (Camera, SecureStore, LocalAuthentication, Notifications). Expo Go alone cannot validate full native entitlement capabilities.
- **Preview APK (`preview`)**: `buildType: "apk"`, `distribution: "internal"`, staging API env vars for QA / 3-school testing.
- **Production App Bundle (`production`)**: `buildType: "app-bundle"` (`.aab`) signed with Google Play Upload Keyring (never commit keystores or passwords to Git).

## Artifact Requirements
- Shared development default package ID: `com.arclivolabs.schoolcloud` (`versionCode: 1`, `version: 1.0.0`). White-label school builds use the configured school-specific `EXPO_PUBLIC_ANDROID_PACKAGE`, generated from the school slug and validated against `com.arclivolabs.school.<slug>`.
- Icons generated in `apps/mobile/assets/icons/`:
  - `icon.png` (1024x1024)
  - `adaptive-icon.png` (1024x1024 foreground, `#4F46E5` adaptive background)
  - `notification-icon.png` (96x96 monochrome glyph)
  - `splash/splash.png` (1024x1024)
- Intent filters for `https://portal.school.arclivolabs.com` (`/assignments`, `/results`, `/payments`, `/invite`, `/meetings`, `/mobile`) configured with `autoVerify: true`. Requires publishing `/.well-known/assetlinks.json` during deployment.

## Current Environment Status
- Phase 10 verification resolved three fictional school configurations with unique Android package IDs. The Android worker uses a separate temporary workspace per build and stages that application's branding files before Expo prebuild/Gradle compilation.
- The current Windows host has JDK 17 but no Android SDK/build-tools, `adb`, or configured school signing keystores. `pnpm --filter @arclivo/mobile export:android` completed and produced an 8.8 MB Hermes JavaScript bundle plus metadata. No APK/AAB has been produced or installed on this host; Metro output must not be described as an APK.
