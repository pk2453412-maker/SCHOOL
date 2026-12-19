# Phase 6 remaining blockers

1. **Isolated QA environment absent in this workspace.** `.env.test.local` and `.env.test.mobile-accounts` do not exist here. Connected Sunrise Public School (`SPS-DEMO-001`) workflows were not executed.
2. **Physical Android verification not performed.** Camera, QR/barcode scanning, biometric lock, push delivery, PDF viewer, file upload, keyboard handling, dark mode, Hindi layout, and session restoration need a development build or device.
3. **Push provider configuration.** Notification delivery requires approved Expo/platform credentials and external project configuration. No paid service was added.
4. **Expo Android bundle export.** The previous checkpoint reported an Expo state write failure at `C:\Users\i-Windows\.expo\state.json`. The path permission was not changed in this run, so final bundle export remains unverified.
5. **Hardware-dependent features cannot be verified in CI/jsdom.** Automated tests cover logic and rendering contracts only.
6. **Remaining functional gaps.** Mobile employee create/edit, onboarding task updates, refunds/invoice/receipt management, visitor pass/enquiry creation, admission verification checklist, transport/vehicle and hostel room creation, inventory stocktakes/asset assignment, examination-lock controls, and real custom-role runtime proof remain open.
7. **Localization.** Hindi entries were added for the new department labels, but a full Hindi layout review on rendered screens is still pending.
