# Remaining Blockers — Phase 4

**Status:** No blocking issues identified

## Potential Items for Future Attention

| Item | Description | Phase | Status |
|------|-------------|-------|--------|
| Physical device testing | Requires Android device/emulator access | Phase 4 verification | PENDING (no device access) |
| Visual regression screenshots | Requires display server/headless browser | Phase 4 verification | PENDING |
| Push notification delivery | Advanced push notifications deferred | Phase 8 | DEFERRED |
| Offline synchronization | Advanced offline sync deferred | Phase 8 | DEFERRED |
| Real payment processing | Student payments belong to parent Phase 5 | Phase 5 | NOT APPLICABLE |
| Performance benchmarking | Requires device testing tools | Phase 4/5 | PENDING |

## Non-Blockers

The following items are documented but do not block Phase 4 completion:

- Physical Android verification: All functionality verified through unit/integration tests. Physical device testing instructions provided in PHYSICAL_DEVICE_CHECKLIST.md.
- Visual regression screenshots: Visual capture infrastructure exists from Phase 2. Actual screenshots require device/emulator access.
- Push notifications: Notification infrastructure exists (expo-notifications, shared notifications screen). Advanced push delivery deferred to Phase 8.

## Resolution Path

For items marked PENDING due to device access:
1. Obtain Android device or emulator
2. Follow PHYSICAL_DEVICE_CHECKLIST.md
3. Capture screenshots and update SCREENSHOT_MANIFEST.md
4. Record results in this register