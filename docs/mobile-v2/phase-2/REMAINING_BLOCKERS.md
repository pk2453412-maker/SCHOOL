# Phase 2 Remaining Blockers & Follow-On Phases

## Current Status & Gaps Outside Local Machine Scope
| Item | Status | Impact / Explanation | Planned Resolution |
| --- | --- | --- | --- |
| Physical Android Handset Verification | **PENDING** | No USB/ADB Android device attached to this Windows host; native hardware back, TalkBack focus order, keyboard pan behavior, and physical touch feel must be confirmed by owner on device. | Owner follows `docs/mobile-v2/phase-1/PHYSICAL_DEVICE_CHECKLIST.md` on Expo Go (`:3000` + `:8081` active). |
| Native Android APK / EAS Binary Build | **NOT BUILT** | Full standalone APK verification (`expo-dev-client` / release keystore build via EAS) requires Expo EAS / Android SDK toolchain credentials not triggered locally; Hermes Android JS bundle (`expo export`) IS verified cleanly. | Run EAS production/preview Android build per white-label school pipeline. |
| Role-Specific Feature Expansions (Phases 3–8) | **PLANNED BY ROADMAP** | Phase 2 focused on complete design system foundation & migration of existing routes; richer School Admin deep management, Student offline packs, Parent in-app chat, Teacher rapid register tools, and Push notifications belong to Phases 3–8. | Proceed to Phase 3 atop this verified UI & API foundation. |
| Non-mobile `@arclivo/web` Pre-Existing Type Errors | **OUTSIDE SCOPE** | 4 unrelated pre-existing TS errors in CMS/sales tests were left untouched per mandatory rule not to alter sales or unrelated web features. | Handled independently outside mobile Phase 1–2. |
