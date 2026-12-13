# Android Build Guide (`com.arclivolabs.schoolcloud`)

## Profiles (`apps/mobile/eas.json`)
- **Development Client (`development`)**: Internal APK with `expo-dev-client` for physical device / emulator debugging (`npx eas build --platform android --profile development` or local `npx expo run:android`). Required for native modules (Camera, SecureStore, LocalAuthentication, Notifications). Expo Go alone cannot validate full native entitlement capabilities.
- **Preview APK (`preview`)**: `buildType: "apk"`, `distribution: "internal"`, staging API env vars for QA / 3-school testing.
- **Production App Bundle (`production`)**: `buildType: "app-bundle"` (`.aab`) signed with Google Play Upload Keyring (never commit keystores or passwords to Git).

## Verified Asset & Manifest Requirements
- Package ID: `com.arclivolabs.schoolcloud` (`versionCode: 1`, `version: 1.0.0`).
- Icons generated in `apps/mobile/assets/icons/`:
  - `icon.png` (1024x1024)
  - `adaptive-icon.png` (1024x1024 foreground, `#4F46E5` adaptive background)
  - `notification-icon.png` (96x96 monochrome glyph)
  - `splash/splash.png` (1024x1024)
- Intent filters for `https://portal.school.arclivolabs.com` (`/assignments`, `/results`, `/payments`, `/invite`, `/meetings`, `/mobile`) configured with `autoVerify: true`. Requires publishing `/.well-known/assetlinks.json` during deployment.

## Current Environment Status
- Windows host has no Android SDK or JDK installed; Metro Android production JS bundle export (`expo export --platform android`) verifies JS bundling cleanly, while APK/AAB Gradle compilation remains unexecuted until run on an Android SDK/JDK or EAS Build runner.
