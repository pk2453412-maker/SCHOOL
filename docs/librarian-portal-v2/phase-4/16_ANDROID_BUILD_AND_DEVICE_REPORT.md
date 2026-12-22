# Android build and device

The local x86_64 debug APK build passed with Temurin JDK 17, compile SDK 37, target SDK 36 and NDK 27.1.12297006.

- APK: `apps/mobile/android/app/build/outputs/apk/debug/app-debug.apk`
- Size: `111,798,046` bytes
- SHA-256: `C82362A97C795827A4CAC7228AEA57B79B030004C3BD2E3484A9E066FD2BD2ED`
- Application ID: `com.arclivo.school.sunrise.qa` (`Sunrise Public School`)
- Build evidence: `artifacts/qa/librarian-phase3/android-embedded-build.log`

## Live emulator execution (`emulator-5554`, Android 17 / API 37)

- Installed successfully via `adb install -r` (`Performing Streamed Install / Success`).
- Launched live on `sdk_gphone64_x86_64` (Android 17 / API 37). Because this is an `expo-dev-client` debug build, Android 17 prompted for `android.permission.ACCESS_LOCAL_NETWORK` and opened `DevLauncherActivity` (`LIB-19`). Connected to Metro via `adb reverse` (`tcp:8081` + `tcp:3001`).
- Signed in with the fictional Librarian account (`librarian@sunrise-demo.local`, `SPS-DEMO-001`) against the isolated QA ERP (`arclivo_qa`).
- Verified live screens (`artifacts/qa/librarian-phase4/android/`):
  - `07-actual-app.png`: Branded Sunrise Public School login screen.
  - `10-librarian-home.png`: Dedicated `Library Desk` Home with live ERP counts (`Issued today: 4`, `Returned today: 2`, `Due today: 0`, `Overdue: 0`, `Ready reservations: 1`, `Lost and damaged: 3`) and 5-tab bar (`Home`, `Catalog`, `Scan`, `Loans`, `More`).
  - `11-catalog.png`: Live catalog rows from PostgreSQL.
  - `12-scan.png`: Mode chips (`Find copy`, `ISBN`, `Issue book`, `Return book`, `Renew loan`, `Mark lost`, `Report damage`), `Open camera` button, and manual barcode/accession fallback.
  - `14-more.png`: Library Desk tools cleanly separated from `Employee Self-Service`.
  - `15-fines.png`: `Quotes only` badge with canonical `USD 0.00` school currency.
  - `17-loans-loaded.png`: Dark-mode Hindi network recovery screen.
  - `20-camera-permission.png`: Dark-mode Hindi login screen with session-expired banner (noted `LIB-18` untranslated English banner).
- Fixed `LIB-16` (`backBehavior="history"` on `<Tabs>` in `apps/mobile/app/(librarian)/_layout.tsx`) and balanced the Home quick actions into a 2×2 grid (`apps/mobile/app/(librarian)/index.tsx`).

Physical Android execution, physical camera barcode decoding, torch hardware, and signed release APK verification remain **NOT TESTED**.
