# Physical Android verification checklist

Status: **PENDING — not executed in this environment.**

## Setup

1. Start the isolated QA backend and run the mobile app with a development build that includes native modules (camera/scanner, notifications, biometrics, file system, PDF).
2. Use only fictional Sunrise Public School (`SPS-DEMO-001`) accounts from the ignored local account file.
3. Do not trigger real payments, refunds, salary disbursements, or real notifications.

## Checks

- [ ] Employee and each departmental account login/logout, session restore, account/school switch.
- [ ] Native navigation, back button, deep links, modal dismissal, safe areas.
- [ ] Camera permission, photo capture, preview/confirm.
- [ ] QR and barcode scanner including flashlight, duplicate-scan prevention, manual fallback.
- [ ] File picker and upload progress/cancel/retry/failure recovery.
- [ ] PDF and image viewer zoom, page navigation, download/share.
- [ ] Biometric opt-in, lock timeout, background/foreground, device-credential fallback.
- [ ] Push permission, token registration, delivery, notification routing, logout cleanup.
- [ ] Offline reads, drafts, queue sync, network recovery, conflict handling, cache cleanup.
- [ ] Keyboard/IME handling on forms, dark mode, Hindi layout, small widths, bottom navigation.
- [ ] Production build hides dev diagnostics/test selectors.

Record device model, OS/build, build type, date, account role, result and screenshot reference. Do not mark an item passed without execution.
