# Phase 6 remaining blockers

1. **Connected workflows need isolated QA services.** The local ignored QA configuration files exist, but Docker/Compose is unavailable and the configured API, PostgreSQL, and Redis ports are not listening. The separate development PostgreSQL service on port 5432 was not used. Rerun the connected workflow suite only after the isolated QA services are available.
2. **Device-specific verification remains open.** The release APK installs and launches on an Android API 37 x86_64 emulator. No physical ARM64 device was available for camera, QR/barcode, biometric hardware, upload, offline recovery, push, or session-restoration checks.
3. **Push provider delivery is unconfigured.** Client registration, inbox and preferences are implemented, but no provider-backed delivery was performed.
4. **Role-by-role acceptance remains open.** Automated checks and route inventory pass; each role still needs connected acceptance against fictional Sunrise Public School records.
5. **Departmental workflows remain unverified end-to-end.** Teacher/student homework exchange, parent attendance/results, employee leave and HR review, sandbox fee receipt, visitor/admission handling, library circulation, route/hostel allocation, inventory movement and published examination results were not exercised in this run.

## Completed locally

- Expo Android bundle export: pass, 7.2 MB.
- Standalone release APK: built, installed and launched on emulator.
- Embedded APK bundle: matches the generated release bundle byte-for-byte.
- Mobile typecheck, mobile tests, root tests, security checks, visual checks and route inventory: pass; see `PHASE_6_FINAL_REPORT.md`.
- Emulator launch and sign-in screenshots: listed in `SCREENSHOT_MANIFEST.md`.

No production database, real payment, or real notification was used. Phase 7 has not started.
