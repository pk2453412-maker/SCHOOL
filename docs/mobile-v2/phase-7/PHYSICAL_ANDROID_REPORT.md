# Android Emulator & Physical Device Verification Report

## Android Emulator Verification (`Medium_Phone_API_37.0`) — **PASS (Launch & Navigation)**

- Device: `emulator-5554` (`sdk_gphone64_x86_64`, Android 17 / API 37, `1080x2400`, ABI `x86_64`).
- Installed artifact: `apps/mobile/android/app/build/outputs/apk/release/app-release.apk` (`56,607,907` bytes, `SHA-256: 5372DAD93D6A04D27C69CEDD83A17C6584CB4B38A97C087DFDBC46E759DDAF12`).
- Streamed install: `Performing Streamed Install` -> `Success`.
- Initial launch check (pre-fix APK): Caught real `TypeError: undefined is not a function` at `src/config/public-env.ts:139` caused by `expo-constants` serializing `null` `extra` fields as `{}`. Fixed in `app.config.ts` and `public-env.ts` (`DEF-708`).
- Post-fix launch check:
  - Foreground activity: `com.arclivo.school.sunrise/com.arclivolabs.schoolcloud.MainActivity`.
  - ReactNativeJS logs: `Running "main"`, **0 JS errors, 0 fatal crashes**.
  - Rendered home/offline-recovery screen cleanly (`emulator-sunrise-live.png`, 51,226 bytes).
  - Tapping **Sign in** navigated cleanly to the school discovery/login flow (`emulator-sunrise-signin.png`, 73,715 bytes) with **0 JS errors**.
- Live authenticated backend session on emulator: **PENDING** (local QA backend server on port `3001` was not started during emulator testing).

## Physical Android Hardware Verification — **PENDING**

No physical ARM64 Android phone was connected via `adb` in this session. Build an `arm64-v8a` preview/release APK and verify on real hardware:

- Launcher icon, splash screen, cold startup, school login against live backend.
- Camera, QR/barcode scanner, file picker, PDF viewer, upload/download.
- Biometric app lock, push notification delivery, offline sync, session restore, logout.
- Update install compatibility with a production-signed keystore and incremented `versionCode`.
